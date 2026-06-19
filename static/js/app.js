document.addEventListener('DOMContentLoaded', () => {
    // State management
    let feedData = null;
    let selectedUpdate = null;
    let activeFilter = 'all';
    let searchQuery = '';
    let isOffline = false;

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
    
    // Mobile Drawer Navigation
    const menuToggleBtn = document.getElementById('menu-toggle-btn');
    const sidebar = document.getElementById('sidebar');
    const sidebarBackdrop = document.getElementById('sidebar-backdrop');
    
    // Empty state reset button
    const resetFiltersBtn = document.getElementById('reset-filters-btn');

    // Connection Status Badge
    const connectionStatus = document.getElementById('connection-status');

    // Toast Container
    const toastContainer = document.getElementById('toast-container');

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
    
    // SVG Circular Progress
    const progressCircle = document.querySelector('.progress-ring__circle');
    const circleRadius = 8;
    const circleCircumference = 2 * Math.PI * circleRadius; // ~50.26

    // Setup initial SVG offset
    if (progressCircle) {
        progressCircle.style.strokeDasharray = `${circleCircumference} ${circleCircumference}`;
        progressCircle.style.strokeDashoffset = circleCircumference;
    }

    // Toast utility
    function showToast(message) {
        const toast = document.createElement('div');
        toast.className = 'toast';
        toast.innerHTML = `
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="width:16px;height:16px;color:var(--type-feature);">
                <polyline points="20 6 9 17 4 12"></polyline>
            </svg>
            <span>${message}</span>
        `;
        toastContainer.appendChild(toast);
        
        // Remove from DOM after transition completes (~3 seconds total)
        setTimeout(() => {
            toast.remove();
        }, 3000);
    }

    // Connection status helper
    function updateConnectionBadge(state) {
        connectionStatus.className = 'status-badge';
        if (state === 'live') {
            connectionStatus.classList.add('live');
            connectionStatus.textContent = 'Live Connection';
            isOffline = false;
        } else if (state === 'cached') {
            connectionStatus.classList.add('cached');
            connectionStatus.textContent = 'Displaying Cache';
            isOffline = false;
        } else {
            connectionStatus.classList.add('offline');
            connectionStatus.textContent = 'Offline Mode';
            isOffline = true;
        }
    }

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
                
                // If forceRefresh, we indicate live. Otherwise state is cached.
                updateConnectionBadge(forceRefresh ? 'live' : 'cached');
                if (forceRefresh) {
                    showToast('Feed refreshed successfully!');
                }
                
                renderFeed();
                showView('feed');
            } else {
                throw new Error(result.message || 'Failed to fetch release notes.');
            }
        } catch (error) {
            console.error('Error loading release notes:', error);
            errorMessage.textContent = error.message;
            updateConnectionBadge('offline');
            showView('error');
            showToast('Failed to load release notes. Working offline.');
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

    // Reset filters
    function resetFilters() {
        searchInput.value = '';
        searchQuery = '';
        activeFilter = 'all';
        filterButtons.forEach(btn => {
            btn.classList.remove('active');
            if (btn.getAttribute('data-type') === 'all') {
                btn.classList.add('active');
            }
        });
        renderFeed();
        showToast('Filters cleared.');
    }

    // Toggle Mobile Sidebar Drawer
    function toggleMobileMenu(forceClose = false) {
        if (forceClose) {
            sidebar.classList.remove('open');
            sidebarBackdrop.classList.remove('active');
        } else {
            sidebar.classList.toggle('open');
            sidebarBackdrop.classList.toggle('active');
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
                    // Set tabIndex for accessibility keyboard focus
                    card.tabIndex = 0;
                    card.setAttribute('data-id', entry.id);
                    card.setAttribute('data-type', update.type);
                    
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
                                <button class="btn btn-primary btn-card-tweet" title="Tweet update">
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

                    // Card select logic
                    const selectCard = () => {
                        document.querySelectorAll('.update-card').forEach(c => c.classList.remove('selected'));
                        selectedUpdate = { 
                            id: entry.id, 
                            date: entry.date, 
                            link: entry.link, 
                            type: update.type, 
                            text: update.content_text,
                            rawUpdate: update,
                            rawEntry: entry
                        };
                        card.classList.add('selected');
                    };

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
                            copyCardText(btn = e.target.closest('.btn-card-copy'), update.content_text);
                            return;
                        }

                        selectCard();
                    });

                    // Select on focus via Keyboard
                    card.addEventListener('focus', () => {
                        selectCard();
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

    function copyCardText(btn, text) {
        navigator.clipboard.writeText(text).then(() => {
            const textSpan = btn.querySelector('span');
            const origText = textSpan.textContent;
            textSpan.textContent = 'Copied!';
            btn.style.borderColor = 'var(--type-feature)';
            btn.style.color = 'var(--type-feature)';
            showToast('Copied release note to clipboard!');
            setTimeout(() => {
                textSpan.textContent = origText;
                btn.style.borderColor = '';
                btn.style.color = '';
            }, 1500);
        }).catch(err => {
            console.error('Failed to copy to clipboard', err);
        });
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
        tweetTextarea.focus();
    }

    function closeTweetModal() {
        tweetModal.classList.remove('active');
    }

    function updateCharCounter() {
        const count = tweetTextarea.value.length;
        charCounter.textContent = `${count} / 280`;
        
        // Progress Circle Calculation
        if (progressCircle) {
            const percentage = Math.min(count / 280, 1);
            const offset = circleCircumference - (percentage * circleCircumference);
            progressCircle.style.strokeDashoffset = offset;
            
            // Adjust colors based on limit warning
            if (count > 280) {
                progressCircle.style.stroke = 'var(--type-deprecation)';
            } else if (count > 250) {
                progressCircle.style.stroke = 'var(--type-issue)';
            } else {
                progressCircle.style.stroke = 'var(--accent-twitter)';
            }
        }

        charCounter.className = 'char-counter';
        if (count > 250) {
            charCounter.classList.add('warning');
        }
        if (count > 280) {
            charCounter.classList.add('error');
        }
    }

    // Keyboard Shortcuts Support
    document.addEventListener('keydown', (e) => {
        // Don't intercept shortcuts if user is typing in inputs or textarea
        if (document.activeElement.tagName === 'INPUT' || document.activeElement.tagName === 'TEXTAREA') {
            // Close modal with escape key even when typing
            if (e.key === 'Escape' && tweetModal.classList.contains('active')) {
                closeTweetModal();
            }
            return;
        }

        const cards = Array.from(document.querySelectorAll('.update-card'));
        if (cards.length === 0) return;

        let activeIndex = cards.findIndex(c => c.classList.contains('selected'));

        if (e.key === 'ArrowDown' || e.key === 'j') {
            e.preventDefault();
            const nextIndex = activeIndex === -1 ? 0 : Math.min(activeIndex + 1, cards.length - 1);
            cards[nextIndex].focus();
            cards[nextIndex].scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        } else if (e.key === 'ArrowUp' || e.key === 'k') {
            e.preventDefault();
            const prevIndex = activeIndex === -1 ? 0 : Math.max(activeIndex - 1, 0);
            cards[prevIndex].focus();
            cards[prevIndex].scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        } else if ((e.key === 'c' || e.key === 'C') && selectedUpdate) {
            e.preventDefault();
            // Trigger copy of selected update
            const selectedCard = cards[activeIndex];
            if (selectedCard) {
                const btn = selectedCard.querySelector('.btn-card-copy');
                copyCardText(btn, selectedUpdate.text);
            }
        } else if ((e.key === 't' || e.key === 'T') && selectedUpdate) {
            e.preventDefault();
            openTweetModal(selectedUpdate.rawEntry, selectedUpdate.rawUpdate);
        } else if (e.key === 'Escape') {
            if (tweetModal.classList.contains('active')) {
                closeTweetModal();
            } else {
                // Clear selection
                document.querySelectorAll('.update-card').forEach(c => c.classList.remove('selected'));
                selectedUpdate = null;
            }
        }
    });

    // Event Listeners
    refreshBtn.addEventListener('click', () => loadFeed(true));
    retryBtn.addEventListener('click', () => loadFeed(true));
    exportCsvBtn.addEventListener('click', exportToCSV);
    
    // Reset Filters Listener
    resetFiltersBtn.addEventListener('click', resetFilters);
    
    // Sidebar Mobile Menu triggers
    menuToggleBtn.addEventListener('click', () => toggleMobileMenu());
    sidebarBackdrop.addEventListener('click', () => toggleMobileMenu(true));
    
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
            toggleMobileMenu(true); // Close mobile drawer on selection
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
        showToast('Exported releases to CSV!');
    }

    // Initial Load
    loadFeed();
});
