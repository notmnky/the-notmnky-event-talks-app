import feedparser
import requests
from flask import Flask, jsonify, render_template, request
from bs4 import BeautifulSoup, NavigableString
import urllib.parse

app = Flask(__name__)

FEED_URL = "https://docs.cloud.google.com/feeds/bigquery-release-notes.xml"

# Simple in-memory cache to keep page loads fast
cached_feed_data = None

def parse_entry_updates(entry):
    html_content = ""
    if entry.get('content'):
        html_content = entry.get('content')[0].value
    else:
        html_content = entry.get('summary', '')
    
    soup = BeautifulSoup(html_content, 'html.parser')
    updates = []
    
    h3_elements = soup.find_all('h3')
    
    if not h3_elements:
        # Fallback if no h3 element is present
        text_content = soup.get_text(separator=' ').strip()
        updates.append({
            "type": "Update",
            "content_html": str(soup),
            "content_text": text_content
        })
        return updates
        
    for h3 in h3_elements:
        update_type = h3.get_text().strip()
        
        sibling_html = []
        sibling_text_parts = []
        
        curr = h3.next_sibling
        while curr and curr.name != 'h3':
            if isinstance(curr, NavigableString):
                text_val = str(curr).strip()
                if text_val:
                    sibling_text_parts.append(text_val)
            else:
                sibling_html.append(str(curr))
                sibling_text_parts.append(curr.get_text().strip())
            curr = curr.next_sibling
            
        content_html = "".join(sibling_html).strip()
        content_text = " ".join(filter(None, sibling_text_parts)).strip()
        
        updates.append({
            "type": update_type,
            "content_html": content_html,
            "content_text": content_text
        })
        
    return updates

def fetch_and_parse_feed():
    global cached_feed_data
    try:
        # Fetch the feed
        feed = feedparser.parse(FEED_URL)
        
        if feed.bozo:
            # If feedparser reports parsing error, check if we got content anyway or raise
            if not feed.entries:
                raise Exception("Failed to parse feed: " + str(feed.bozo_exception))
        
        parsed_entries = []
        for index, entry in enumerate(feed.entries):
            updates = parse_entry_updates(entry)
            
            parsed_entries.append({
                "id": entry.get('id', str(index)),
                "date": entry.get('title', 'Unknown Date'),
                "updated": entry.get('updated', ''),
                "link": entry.get('link', ''),
                "updates": updates
            })
            
        cached_feed_data = {
            "title": feed.feed.get('title', 'BigQuery Release Notes'),
            "subtitle": feed.feed.get('subtitle', 'Latest updates and announcements'),
            "entries": parsed_entries
        }
        return cached_feed_data, None
    except Exception as e:
        return None, str(e)

@app.route('/')
def index():
    return render_template('index.html')

@app.route('/api/releases')
def get_releases():
    global cached_feed_data
    force_refresh = request.args.get('refresh', 'false').lower() == 'true'
    
    if cached_feed_data is None or force_refresh:
        data, error = fetch_and_parse_feed()
        if error:
            return jsonify({"status": "error", "message": error}), 500
        return jsonify({"status": "success", "data": data})
    
    return jsonify({"status": "success", "data": cached_feed_data})

if __name__ == '__main__':
    app.run(debug=True, host='0.0.0.0', port=5001)
