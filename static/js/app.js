document.addEventListener('DOMContentLoaded', () => {
    // State management
    let feedData = null;
    let selectedUpdate = null;
    let activeFilter = 'all';
    let searchQuery = '';

    // DOM Elements
    const refreshBtn = document.getElementById('refresh-btn');
    const retryBtn = document.getElementById('retry-btn');
    const refreshSpinner = document.getElementById('refresh-spinner');
    const refreshIcon = document.getElementById('refresh-icon');
    const lastUpdatedTime = document.getElementById('last-updated-time');
    const feedSubtitle = document.getElementById('feed-subtitle');
    const searchInput = document.getElementById('search-input');
    const filterButtons = document.querySelectorAll('.filter-btn');
    const exportCsvBtn = document.getElementById('export-csv-btn');

    // State views
    const loadingState = document.getElementById('loading-state');
    const errorState = document.getElementById('error-state');
    const emptyState = document.getElementById('empty-state');
    const feedContainer = document.getElementById('feed-container');
    const errorMessage = document.getElementById('error-message');

    // Tweet Modal Elements
    const tweetModal = document.getElementById('tweet-modal');
    const tweetTextarea = document.getElementById('tweet-textarea');
    const charCounter = document.getElementById('char-counter');
    const previewUpdateType = document.getElementById('preview-update-type');
    const previewUpdateText = document.getElementById('preview-update-text');
    const closeModelBtn = document.getElementById('close-modal-btn');
    const cancelTweetBtn = document.getElementById('cancel-tweet-btn');
    const submitTweetBtn = document.getElementById('submit-tweet-btn');

    // Fetch and render feed data
    async function loadFeed(forceRefresh = false) {
        setLoading(true);
        try {
            const url = forceRefresh ? '/api/releases?refresh=true' : '/api/releases';
            const response = await fetch(url);
            const result = await response.json();

            if (result.status === 'success') {
                feedData = result.data;
                lastUpdatedTime.textContent = `Last updated: ${new Date().toLocaleTimeString()}`;
                feedSubtitle.textContent = feedData.subtitle || 'Latest updates and announcements';
                renderFeed();
                showView('feed');
            } else {
                throw new Error(result.message || 'Failed to fetch release notes.');
            }
        } catch (error) {
            console.error('Error loading release notes:', error);
            errorMessage.textContent = error.message;
            showView('error');
        } finally {
            setLoading(false);
        }
    }

    function setLoading(isLoading) {
        if (isLoading) {
            refreshSpinner.classList.remove('hidden');
            refreshIcon.classList.add('hidden');
            refreshBtn.disabled = true;
        } else {
            refreshSpinner.classList.add('hidden');
            refreshIcon.classList.remove('hidden');
            refreshBtn.disabled = false;
        }
    }

    function showView(viewName) {
        loadingState.classList.add('hidden');
        errorState.classList.add('hidden');
        emptyState.classList.add('hidden');
        feedContainer.classList.add('hidden');

        if (viewName === 'loading') {
            loadingState.classList.remove('hidden');
        } else if (viewName === 'error') {
            errorState.classList.remove('hidden');
        } else if (viewName === 'empty') {
            emptyState.classList.remove('hidden');
        } else if (viewName === 'feed') {
            feedContainer.classList.remove('hidden');
        }
    }

    // Render feed to container with filter and search applied
    function renderFeed() {
        if (!feedData || !feedData.entries || feedData.entries.length === 0) {
            showView('empty');
            return;
        }

        feedContainer.innerHTML = '';
        let visibleEntriesCount = 0;

        feedData.entries.forEach(entry => {
            // Filter updates within the entry
            const filteredUpdates = entry.updates.filter(update => {
                const matchesFilter = activeFilter === 'all' || update.type.toLowerCase() === activeFilter.toLowerCase();
                const matchesSearch = !searchQuery || 
                    update.type.toLowerCase().includes(searchQuery.toLowerCase()) || 
                    update.content_text.toLowerCase().includes(searchQuery.toLowerCase()) ||
                    entry.date.toLowerCase().includes(searchQuery.toLowerCase());
                return matchesFilter && matchesSearch;
            });

            if (filteredUpdates.length > 0) {
                visibleEntriesCount++;
                const feedGroup = document.createElement('div');
                feedGroup.className = 'feed-group';

                const header = document.createElement('div');
                header.className = 'feed-date-header';
                header.innerHTML = `
                    <span>${entry.date}</span>
                `;
                feedGroup.appendChild(header);

                const grid = document.createElement('div');
                grid.className = 'updates-grid';

                filteredUpdates.forEach(update => {
                    const card = document.createElement('div');
                    card.className = `update-card ${selectedUpdate && selectedUpdate.id === entry.id && selectedUpdate.type === update.type ? 'selected' : ''}`;
                    
                    const badgeClass = getBadgeClass(update.type);
                    
                    card.innerHTML = `
                        <div class="card-header">
                            <span class="badge ${badgeClass}">${update.type}</span>
                            <div class="card-actions">
                                <button class="btn btn-secondary btn-card-copy" title="Copy text to clipboard">
                                    <svg class="copy-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="width: 14px; height: 14px;">
                                        <rect x="9" y="9" width="13" height="13" rx="2" ry="2"></rect>
                                        <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"></path>
                                    </svg>
                                    <span>Copy</span>
                                </button>
                                <button class="btn btn-primary btn-card-tweet">
                                    <svg class="twitter-icon" viewBox="0 0 24 24" fill="currentColor">
                                        <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"/>
                                    </svg>
                                    Tweet
                                </button>
                            </div>
                        </div>
                        <div class="card-content">
                            ${update.content_html}
                        </div>
                    `;

                    // Card select event
                    card.addEventListener('click', (e) => {
                        // If user click tweet button
                        if (e.target.closest('.btn-card-tweet')) {
                            e.stopPropagation();
                            openTweetModal(entry, update);
                            return;
                        }

                        // If user click copy button
                        if (e.target.closest('.btn-card-copy')) {
                            e.stopPropagation();
                            const btn = e.target.closest('.btn-card-copy');
                            navigator.clipboard.writeText(update.content_text).then(() => {
                                const textSpan = btn.querySelector('span');
                                const origText = textSpan.textContent;
                                textSpan.textContent = 'Copied!';
                                btn.style.borderColor = 'var(--type-feature)';
                                btn.style.color = 'var(--type-feature)';
                                setTimeout(() => {
                                    textSpan.textContent = origText;
                                    btn.style.borderColor = '';
                                    btn.style.color = '';
                                }, 1500);
                            }).catch(err => {
                                console.error('Failed to copy to clipboard', err);
                            });
                            return;
                        }

                        // Toggle selection
                        document.querySelectorAll('.update-card').forEach(c => c.classList.remove('selected'));
                        
                        if (selectedUpdate && selectedUpdate.id === entry.id && selectedUpdate.type === update.type) {
                            selectedUpdate = null;
                        } else {
                            selectedUpdate = { id: entry.id, date: entry.date, link: entry.link, type: update.type, text: update.content_text };
                            card.classList.add('selected');
                        }
                    });

                    grid.appendChild(card);
                });

                feedGroup.appendChild(grid);
                feedContainer.appendChild(feedGroup);
            }
        });

        if (visibleEntriesCount === 0) {
            showView('empty');
        } else {
            showView('feed');
        }
    }

    function getBadgeClass(type) {
        const t = type.toLowerCase();
        if (t.includes('feature')) return 'feature';
        if (t.includes('announcement')) return 'announcement';
        if (t.includes('issue')) return 'issue';
        if (t.includes('deprecation')) return 'deprecation';
        return 'default';
    }

    // Modal Handlers
    function openTweetModal(entry, update) {
        const dateStr = entry.date;
        const typeStr = update.type;
        let mainText = update.content_text;
        
        // Truncate main text to fit within Twitter limits including link and hashtags
        const link = entry.link || 'https://cloud.google.com/bigquery/docs/release-notes';
        const templatePrefix = `🚀 BigQuery ${typeStr} (${dateStr}): `;
        const templateSuffix = `\n\n#BigQuery #GoogleCloud\n${link}`;
        
        const availableLength = 280 - templatePrefix.length - templateSuffix.length;
        
        if (mainText.length > availableLength) {
            mainText = mainText.substring(0, availableLength - 3) + '...';
        }

        const draftTweet = `${templatePrefix}${mainText}${templateSuffix}`;
        
        tweetTextarea.value = draftTweet;
        updateCharCounter();

        // Update preview
        previewUpdateType.className = `preview-badge ${getBadgeClass(update.type)}`;
        previewUpdateType.textContent = update.type;
        previewUpdateText.innerHTML = update.content_html;

        tweetModal.classList.add('active');
    }

    function closeTweetModal() {
        tweetModal.classList.remove('active');
    }

    function updateCharCounter() {
        const count = tweetTextarea.value.length;
        charCounter.textContent = `${count} / 280`;
        
        charCounter.className = 'char-counter';
        if (count > 260) {
            charCounter.classList.add('warning');
        }
        if (count > 280) {
            charCounter.classList.add('error');
        }
    }

    // Event Listeners
    refreshBtn.addEventListener('click', () => loadFeed(true));
    retryBtn.addEventListener('click', () => loadFeed(true));
    exportCsvBtn.addEventListener('click', exportToCSV);
    
    closeModelBtn.addEventListener('click', closeTweetModal);
    cancelTweetBtn.addEventListener('click', closeTweetModal);
    
    tweetTextarea.addEventListener('input', updateCharCounter);

    submitTweetBtn.addEventListener('click', () => {
        const text = tweetTextarea.value;
        if (text.length > 280) {
            alert('Your tweet exceeds the 280 character limit.');
            return;
        }
        const twitterUrl = `https://twitter.com/intent/tweet?text=${encodeURIComponent(text)}`;
        window.open(twitterUrl, '_blank');
        closeTweetModal();
    });

    // Close modal on click outside
    tweetModal.addEventListener('click', (e) => {
        if (e.target === tweetModal) {
            closeTweetModal();
        }
    });

    // Filter Buttons logic
    filterButtons.forEach(button => {
        button.addEventListener('click', () => {
            filterButtons.forEach(btn => btn.classList.remove('active'));
            button.classList.add('active');
            activeFilter = button.getAttribute('data-type');
            renderFeed();
        });
    });

    // Search logic with Debouncing
    let searchTimeout = null;
    searchInput.addEventListener('input', (e) => {
        clearTimeout(searchTimeout);
        searchTimeout = setTimeout(() => {
            searchQuery = e.target.value;
            renderFeed();
        }, 300);
    });

    function exportToCSV() {
        if (!feedData || !feedData.entries) return;

        const rows = [
            ['Date', 'Update Type', 'Link', 'Content'] // headers
        ];

        feedData.entries.forEach(entry => {
            const filteredUpdates = entry.updates.filter(update => {
                const matchesFilter = activeFilter === 'all' || update.type.toLowerCase() === activeFilter.toLowerCase();
                const matchesSearch = !searchQuery || 
                    update.type.toLowerCase().includes(searchQuery.toLowerCase()) || 
                    update.content_text.toLowerCase().includes(searchQuery.toLowerCase()) ||
                    entry.date.toLowerCase().includes(searchQuery.toLowerCase());
                return matchesFilter && matchesSearch;
            });

            filteredUpdates.forEach(update => {
                const cleanContent = update.content_text.replace(/"/g, '""');
                const cleanLink = entry.link || '';
                const cleanType = update.type.replace(/"/g, '""');
                const cleanDate = entry.date.replace(/"/g, '""');
                rows.push([`"${cleanDate}"`, `"${cleanType}"`, `"${cleanLink}"`, `"${cleanContent}"`]);
            });
        });

        if (rows.length <= 1) {
            alert('No records available to export.');
            return;
        }

        const csvString = rows.map(e => e.join(",")).join("\n");
        const blob = new Blob([csvString], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.setAttribute("href", url);
        link.setAttribute("download", `bigquery_release_notes_${activeFilter}_export.csv`);
        link.style.visibility = 'hidden';
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(url);
    }

    // Initial Load
    loadFeed();
});
