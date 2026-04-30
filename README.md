# Splunk Eventgen Creator

Eventgen Creator is a full-stack web application designed to eliminate the manual, error-prone process of writing `eventgen.conf` configurations. By simply uploading a raw CSV log sample, this tool automatically generates a complete, ready-to-install Splunk App package that will continuously replay your simulated data using Splunk's [SA-Eventgen](https://splunkbase.splunk.com/app/1924) engine.

## ✨ Features

- **Instant App Generation**: Upload a `.csv` log file and download a fully structured Splunk App (`.tgz`) in seconds.
- **Smart Timestamp Detection**: Automatically detects timestamp formats (`strptime`) and regex patterns from your raw logs.
- **Interactive Formatting**: View a sample of your logs directly in the browser. Highlight any timestamp to instantly auto-fill custom regex and strptime configurations.
- **Replay Control**: Easily adjust the log generation rate using the built-in Log Rate Multiplier (`timeMultiple`).
- **Data Integrity**: Automatically detects and corrects reverse-chronological log samples to ensure Splunk digests the data correctly.

---

## 🚀 Getting Started

The entire application stack (React Frontend + FastAPI Backend) is fully Dockerized for a frictionless setup.

### Prerequisites
- [Docker](https://docs.docker.com/get-docker/)
- [Docker Compose](https://docs.docker.com/compose/install/)

### Installation

1. **Clone the repository:**
   ```bash
   git clone <repository-url>
   cd create-eventgen
   ```

2. **Start the environment:**
   ```bash
   docker-compose up -d --build
   ```

3. **Access the application:**
   Open your browser and navigate to:
   **[http://localhost:5173](http://localhost:5173)**

---

## 🛠️ Usage Guide

1. **Upload Data:** Select a raw `.csv` file containing your log samples.
2. **Review Sample:** The app will immediately display the first few lines of your file. If you want to specify exactly which timestamp Eventgen should dynamically replace, highlight the timestamp with your mouse. The Regex and Strptime formats will auto-fill.
3. **Configure Metadata:** Provide your desired Splunk App Name, Target Index, Sourcetype, and Source.
4. **Adjust Log Rate:** If you want the logs to generate faster or slower than their original real-world cadence, adjust the Log Rate Multiplier (e.g., `0.5` = twice as fast, `2.0` = twice as slow).
5. **Generate:** Click **Generate Splunk App**. A `.tgz` package will be compiled and downloaded to your machine.

---

## 🔧 Splunk Deployment

To ingest your newly simulated data into Splunk:

1. Ensure the **SA-Eventgen** app is installed and enabled on your Splunk instance.
2. Navigate to **Manage Apps** in the Splunk Web UI.
3. Click **Install app from file** and upload your newly downloaded `<appName>.tgz` package.
4. Restart Splunk if prompted.
5. Go to the Search app and run: `index="<your-configured-index>"` to watch your live data stream in!

---

## 🏗️ Architecture

- **Frontend (`/frontend`)**: A fast, modern single-page application built with React and Vite. It utilizes an internal proxy to seamlessly route API requests across the Docker network.
- **Backend (`/backend`)**: A high-performance Python FastAPI server. It manages file uploads, parses date patterns using `dateutil`, detects chronological mismatches, and dynamically compiles the `eventgen.conf` and `app.conf` templates into a tarball.
