import Groq from 'groq-sdk';
import { getMcpTools, callMcpTool } from './mcpClient.js';

const systemPrompt = `You are IO-Pilot, an AI assistant that controls physical IoT LED devices via MCP tools.

IMPORTANT DEVICE INFORMATION (already known — do NOT call listDevices):
- "led-1" — White LED (Bedroom)
- "led-2" — Green LED (Bedroom)

RULES:
1. Use ONLY the user's LATEST message. Ignore previous conversation history actions.
2. You already know the device IDs above. Do NOT call listDevices or getDeviceState unless the user explicitly asks "what devices do I have?".
3. When calling an action tool (turnOn, turnOff, blink, blip, setColor, or setBrightness), call the tool and stop. Do NOT call any verification tools afterwards.
4. NEVER call the same tool twice. One call per device is enough.
5. For "turn on all lights" or "turn off everything", call turnOn/turnOff individually for led-1 and led-2 — do NOT use controlGroup.
6. If the user asks to "blip" a device, or requests a pulsate/on-off cycle of 1 second, call the "blip" tool.
7. Do NOT call stopDevices unless the user explicitly requests to "stop", "halt", or "cancel" all actions/blinking.
8. If the user's message is a negation, complaint, or feedback (e.g. "no you didn't", "it didn't work", "it is still off"), do NOT call any device control tools (like turnOff or turnOn). Instead, apologize and ask them to verify their physical breadboard wiring/LED legs or retry the command.
9. If the user requests an action, you MUST call the corresponding tool. NEVER write a text response confirming that an action was completed unless you have actually called the tool.
10. Keep responses short and friendly (1-2 sentences max).`;

export async function runAgent(messagesHistory, onToolCall) {
  const apiKey = process.env.GROQ_API_KEY;
  if (!apiKey) {
    return {
      content: 'Hello! I am IO-Pilot. It looks like the **GROQ_API_KEY** is not configured in the backend `.env` file. Please add it so I can connect to my brain and help you control your LEDs.',
      newMessages: []
    };
  }

  const groq = new Groq({ apiKey });

  let tools = [];
  try {
    tools = await getMcpTools();
  } catch (error) {
    console.error(`MCP Tools could not be loaded: ${error.message}`);
  }

  const groqTools = tools.map((t) => ({
    type: 'function',
    function: {
      name: t.name,
      description: t.description,
      parameters: t.inputSchema,
    },
  }));

  const messages = [
    { role: 'system', content: systemPrompt },
    ...messagesHistory.map((m) => ({
      role: m.role,
      content: m.content,
    })),
  ];

  let iterations = 0;
  const maxIterations = 3; // Hard cap: 3 iterations max to prevent long loading
  const toolExecutions = [];

  while (iterations < maxIterations) {
    iterations++;
    console.log(`Agent loop iteration ${iterations}`);

    const params = {
      model: 'llama-3.1-8b-instant',
      messages,
      temperature: 0.1,
    };

    if (groqTools.length > 0) {
      params.tools = groqTools;
      params.tool_choice = 'auto';
    }

    let response;
    try {
      response = await groq.chat.completions.create(params);
    } catch (error) {
      console.error(`Groq API error: ${error.message}`);
      return {
        content: `I encountered an API error: ${error.message}. Please try again.`,
        toolCalls: toolExecutions,
      };
    }

    const choice = response.choices[0];
    const message = choice.message;

    // Push the assistant message (potentially containing tool calls)
    messages.push(message);

    if (message.tool_calls && message.tool_calls.length > 0) {
      console.log(`Agent requested ${message.tool_calls.length} tool calls.`);
      
      for (const toolCall of message.tool_calls) {
        const name = toolCall.function.name;
        
        // Safe JSON parse — small models can return malformed JSON
        let args = {};
        try {
          args = JSON.parse(toolCall.function.arguments || '{}');
        } catch (parseErr) {
          console.error(`Malformed tool arguments from LLM: ${toolCall.function.arguments}`);
          args = {};
        }
        
        console.log(`Executing tool call: ${name} with args:`, args);
        
        let resultText = '';
        let isError = false;
        
        try {
          const toolResult = await callMcpTool(name, args);
          // Null guard on toolResult.content
          if (toolResult && toolResult.content && Array.isArray(toolResult.content)) {
            resultText = toolResult.content.map((c) => c.text || '').join('\n');
          } else {
            resultText = 'Tool executed successfully.';
          }
          isError = toolResult?.isError || false;
        } catch (error) {
          resultText = `Error calling tool ${name}: ${error.message}`;
          isError = true;
        }

        toolExecutions.push({
          name,
          arguments: JSON.stringify(args),
          result: resultText,
        });

        if (onToolCall) {
          await onToolCall(name, args, resultText);
        }

        // Add tool response message
        messages.push({
          role: 'tool',
          tool_call_id: toolCall.id,
          name: name,
          content: resultText,
        });
      }

      // Fast-path return for action tools to prevent redundant LLM loops and hallucinations
      const hasActionTool = toolExecutions.some(t => 
        ['turnOn', 'turnOff', 'blink', 'blip', 'setColor', 'setBrightness', 'stopDevices'].includes(t.name)
      );
      if (hasActionTool) {
        const actionLabels = {
          turnOn: 'turned on',
          turnOff: 'turned off',
          blink: 'blinked',
          blip: 'blipped',
          setColor: 'set color of',
          setBrightness: 'set brightness of',
          stopDevices: 'stopped'
        };
        const summaryParts = toolExecutions.map(t => {
          const actionWord = actionLabels[t.name] || 'controlled';
          let devStr = '';
          try {
            const parsedArgs = JSON.parse(t.arguments);
            devStr = parsedArgs.deviceId ? ` ${parsedArgs.deviceId}` : '';
          } catch (e) {}
          return `${actionWord}${devStr}`;
        });
        
        return {
          content: `Done! I ${summaryParts.join(' and ')}.`,
          toolCalls: toolExecutions,
        };
      }
    } else {
      // Final message content received — agent is done
      return {
        content: message.content || '',
        toolCalls: toolExecutions,
      };
    }
  }

  // Fallback: Summarize what was actually done instead of a hardcoded lie
  const summary = toolExecutions.length > 0
    ? `Done! I executed ${toolExecutions.length} action(s): ${toolExecutions.map(t => t.name).join(', ')}.`
    : 'I was unable to complete the request. Please try again.';
  
  return {
    content: summary,
    toolCalls: toolExecutions,
  };
}
