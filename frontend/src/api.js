export async function generateEventgenApp(formData) {
  try {
    const response = await fetch('/api/generate', {
      method: 'POST',
      body: formData,
    });
    
    if (!response.ok) {
      throw new Error(`Generation failed: ${response.statusText}`);
    }
    
    // Download the blob
    const blob = await response.blob();
    const contentDisposition = response.headers.get('content-disposition');
    let filename = 'eventgen_app.tgz';
    if (contentDisposition && contentDisposition.includes('filename=')) {
        filename = contentDisposition.split('filename=')[1].replace(/"/g, '');
    }
    
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    window.URL.revokeObjectURL(url);
    a.remove();
    
    return true;
  } catch (error) {
    console.error(error);
    return false;
  }
}

export async function guessTimestampFormat(text) {
  try {
    const response = await fetch('/api/guess-format', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ text })
    });
    
    if (!response.ok) return null;
    return await response.json();
  } catch (error) {
    console.error("Failed to guess format:", error);
    return null;
  }
}
