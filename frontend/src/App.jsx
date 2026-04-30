import { useState } from 'react'
import { generateEventgenApp, guessTimestampFormat } from './api'
import './index.css'

function App() {
  const [file, setFile] = useState(null)
  const [appName, setAppName] = useState('TA-custom-eventgen')
  const [index, setIndex] = useState('main')
  const [sourcetype, setSourcetype] = useState('csv')
  const [source, setSource] = useState('eventgen:web:app')
  const [hasHeader, setHasHeader] = useState(true)
  const [loading, setLoading] = useState(false)
  const [isSuccess, setIsSuccess] = useState(false)
  const [logSample, setLogSample] = useState('')
  const [customRegex, setCustomRegex] = useState('')
  const [customFormat, setCustomFormat] = useState('')
  const [requireManualInput, setRequireManualInput] = useState(false)
  const [timeMultiple, setTimeMultiple] = useState('1')

  const handleFileChange = (e) => {
    const selectedFile = e.target.files[0];
    setFile(selectedFile);
    if (selectedFile) {
      const reader = new FileReader();
      reader.onload = (evt) => {
        const text = evt.target.result;
        // Skip header if needed? Wait, if we just show top 5 lines, it's fine. 
        // We filter out empty lines and grab the first few.
        const lines = text.split('\n').filter(l => l.trim().length > 0).slice(0, 5);
        setLogSample(lines.join('\n'));
      };
      reader.readAsText(selectedFile.slice(0, 10240));
    } else {
      setLogSample('');
    }
  };

  const handleMouseUp = async () => {
    const selection = window.getSelection().toString().trim();
    if (selection) {
      const result = await guessTimestampFormat(selection);
      if (result && result.regex && result.format) {
        setCustomRegex(result.regex);
        setCustomFormat(result.format);
        setRequireManualInput(false);
      } else {
        setRequireManualInput(true);
      }
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (!file) {
      alert("Please upload a CSV file")
      return
    }

    setLoading(true)
    const formData = new FormData()
    formData.append('file', file)
    formData.append('appName', appName)
    formData.append('index', index)
    formData.append('sourcetype', sourcetype)
    formData.append('source', source)
    formData.append('hasHeader', hasHeader)
    formData.append('timeMultiple', timeMultiple)
    if (customRegex) formData.append('customRegex', customRegex)
    if (customFormat) formData.append('customFormat', customFormat)

    const success = await generateEventgenApp(formData)
    setLoading(false)
    if (success) {
      setIsSuccess(true)
    } else {
      alert("Failed to generate the app. See console for details.")
    }
  }

  const resetForm = () => {
    setFile(null)
    setAppName('TA-custom-eventgen')
    setIndex('main')
    setSourcetype('csv')
    setSource('eventgen:web:app')
    setHasHeader(true)
    setIsSuccess(false)
    setLogSample('')
    setCustomRegex('')
    setCustomFormat('')
    setRequireManualInput(false)
    setTimeMultiple('1')
  }

  if (isSuccess) {
    return (
      <div className="app-container success-container">
        <h1>App Generated! 🎉</h1>
        <div className="success-content">
          <p className="success-subtitle">Your Splunk app <strong>{appName}</strong> has been downloaded.</p>
          
          <div className="install-guide">
            <h2>Installation Guide</h2>
            <ol>
              <li>
                <strong>Install SA-Eventgen:</strong> Ensure the <a href="https://splunkbase.splunk.com/app/1924" target="_blank" rel="noreferrer">SA-Eventgen</a> app is installed and enabled on your Splunk instance. This is required for the events to be generated.
              </li>
              <li>
                <strong>Install Your App:</strong> Go to "Manage Apps" in Splunk and install the downloaded <code>{appName}.tar.gz</code> file.
              </li>
              <li>
                <strong>Restart Splunk:</strong> Restart your Splunk instance if prompted.
              </li>
              <li>
                <strong>Verify:</strong> Search for <code>index="{index}" sourcetype="{sourcetype}"</code> in Splunk to see your dynamically generated data!
              </li>
            </ol>
          </div>

          <button onClick={resetForm} className="secondary-button">
            Create Another App
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="app-container">
      <h1>Eventgen Creator</h1>
      <p style={{color: '#8b949e', marginTop: '-1rem'}}>Upload a CSV to instantly generate a timestamp-updating Splunk App</p>
      
      <form onSubmit={handleSubmit} style={{display: 'flex', flexDirection: 'column', gap: '1.5rem'}}>
        <div className="form-group">
          <label>CSV File</label>
          <input type="file" accept=".csv" onChange={handleFileChange} required />
        </div>

        {logSample && (
          <div className="form-group">
            <label>Log Sample <span style={{fontSize: '0.8rem', fontWeight: 'normal', color: '#8b949e'}}>(Highlight the timestamp to auto-detect format)</span></label>
            <pre 
              onMouseUp={handleMouseUp} 
              style={{
                backgroundColor: '#161b22', 
                padding: '1rem', 
                borderRadius: '6px', 
                overflowX: 'auto',
                border: '1px solid #30363d',
                cursor: 'text',
                fontSize: '0.85rem'
              }}
            >
              {logSample}
            </pre>
          </div>
        )}

        {(customRegex || requireManualInput) && (
          <div style={{display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem', padding: '1rem', backgroundColor: '#1c2128', borderRadius: '6px', border: '1px solid #444c56'}}>
            <div className="form-group">
              <label>Timestamp Regex</label>
              <input type="text" value={customRegex} onChange={(e) => setCustomRegex(e.target.value)} placeholder="(e.g. \d{4}-\d{2}-\d{2})" required={requireManualInput} />
            </div>
            <div className="form-group">
              <label>Strptime Format</label>
              <input type="text" value={customFormat} onChange={(e) => setCustomFormat(e.target.value)} placeholder="(e.g. %Y-%m-%d)" required={requireManualInput} />
            </div>
          </div>
        )}

        {requireManualInput && !customRegex && (
          <p style={{color: '#ff7b72', fontSize: '0.85rem', marginTop: '-1rem'}}>
            Could not auto-detect format. Please provide the regex and strptime format manually.
          </p>
        )}

        <div className="form-group">
          <label>App Name</label>
          <input type="text" value={appName} onChange={(e) => setAppName(e.target.value)} required />
        </div>

        <div style={{display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem'}}>
          <div className="form-group">
            <label>Target Index</label>
            <input type="text" value={index} onChange={(e) => setIndex(e.target.value)} required />
          </div>
          <div className="form-group">
            <label>Sourcetype</label>
            <input type="text" value={sourcetype} onChange={(e) => setSourcetype(e.target.value)} required />
          </div>
        </div>

        <div style={{display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem'}}>
          <div className="form-group">
            <label>Source</label>
            <input type="text" value={source} onChange={(e) => setSource(e.target.value)} required />
          </div>
          <div className="form-group">
            <label>Log Rate Multiplier</label>
            <input type="number" step="0.1" min="0.1" value={timeMultiple} onChange={(e) => setTimeMultiple(e.target.value)} required />
          </div>
        </div>

        <div className="toggle-group">
          <label className="toggle-switch">
            <input type="checkbox" checked={hasHeader} onChange={(e) => setHasHeader(e.target.checked)} />
            <span className="slider"></span>
          </label>
          <span style={{color: '#8b949e', fontSize: '0.9rem', fontWeight: '600'}}>CSV has a header row</span>
        </div>

        <button type="submit" disabled={loading || !file}>
          {loading ? 'Generating...' : 'Generate Splunk App'}
        </button>
      </form>
    </div>
  )
}

export default App
