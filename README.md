# BigQuery Release Notes Dashboard

A premium web application built using **Python Flask** and **plain vanilla HTML, CSS, and JavaScript** that fetches the latest BigQuery release notes and allows you to select, customize, and share them on X (Twitter).

---

## 🎨 Features

- **RSS/Atom Feed Integration:** Dynamically fetches and parses release notes directly from the official Google Cloud Feed.
- **Granular Update Parsing:** Automatically breaks down daily release note batches into individual items (Features, Announcements, Issues, Deprecations) for a cleaner reading experience.
- **Sleek UI/UX (Dark Mode):** A premium, glassmorphic layout inspired by modern design patterns, complete with type badges, interactive card states, and smooth hover effects.
- **Advanced Filtering & Search:**
  - Fast filter tabs to view specific update categories.
  - Live, debounced search that indexes across titles, descriptions, and dates.
- **Interactive Tweeting:** Select any release update to open an interactive tweet composer, pre-filled with the update title, text, link, and hashtags, complete with a real-time character limit warning counter (280 max).
- **On-Demand Refresh:** A responsive refresh button with loading spinner indicator to fetch the absolute latest feed updates instantly.

---

## 📂 Project Structure

```
bq-releases-notes/
├── app.py                  # Flask Application server (Feed parser & REST API)
├── templates/
│   └── index.html          # Dashboard HTML skeleton with responsive layouts
└── static/
    ├── css/
    │   └── style.css       # Premium modern style rules
    └── js/
        └── app.js          # Interactive frontend controller & search logic
```

---

## ⚙️ Running the Application

### 1. Set Up Environment
Ensure you have Python 3.10+ installed. In your terminal, initialize and activate the virtual environment:

```bash
# Set up virtual environment
python3 -m venv .venv
source .venv/bin/activate

# Install dependencies
pip install flask feedparser beautifulsoup4 requests
```

### 2. Start the Server
Run the Flask server:

```bash
python3 app.py
```

The application will be served at [http://127.0.0.1:5001](http://127.0.0.1:5001).

---

## 📝 Usage Guide

1. **Browse Updates:** The page loads the latest feed entries instantly.
2. **Filter & Search:** Use the sidebar filters to isolate features, issues, etc. Type keywords in the search box to find specific releases.
3. **Select & Tweet:** Hover over any card and click the **Tweet** button. A customized composer modal will pop up. You can edit the text and click **Post to X (Twitter)** to open the pre-filled post directly in Twitter.
