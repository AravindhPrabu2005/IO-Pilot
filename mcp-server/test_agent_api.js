async function testAgent() {
  console.log('Sending message "blink led-1 3 times" to the backend agent...');
  try {
    const res = await fetch('http://localhost:5000/api/chat', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ message: 'blink led-1 3 times' }),
    });

    if (!res.ok) {
      const errText = await res.text();
      console.error('API Error Response:', errText);
      return;
    }

    const data = await res.json();
    console.log('User Message Saved:', data.userMessage.content);
    console.log('Assistant Response:', data.assistantMessage.content);
    console.log('Tool Calls Executed:', JSON.stringify(data.assistantMessage.toolCalls, null, 2));
  } catch (err) {
    console.error('Request failed:', err.message);
  }
}

testAgent();
