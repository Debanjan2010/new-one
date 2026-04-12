// Main Application Logic
class NebulaApp {
    constructor() {
        this.currentView = 'home';
        this.playlists = JSON.parse(localStorage.getItem('user_playlists') || '[]');
        this.likedSongs = JSON.parse(localStorage.getItem('liked_songs') || '[]');
        this.searchDebounce = null;
        
        this.initialize();
    }

    initialize() {
        this.setupEventListeners();
        this.setupTheme();
        this.loadSidebarPlaylists();
        
        // Check authentication
        if (!window.spotifyApi.accessToken) {
            document.getElementById('loading-screen').classList.add('hidden');
            document.getElementById('auth-modal').classList.remove('hidden');
        } else {
            this.loadApp();
        }
    }

    setupEventListeners() {
        // Navigation
        document.querySelectorAll('.nav-item').forEach(item => {
            item.addEventListener('click', (e) => {
                const view = e.currentTarget.dataset.view;
                this.navigateTo(view);
            });
        });

        // Auth
        document.getElementById('spotify-login').addEventListener('click', () => {
            window.spotifyApi.authorize();
        });

        document.getElementById('guest-mode').addEventListener('click', () => {
            document.getElementById('auth-modal').classList.add('hidden');
            document.getElementById('app').classList.remove('hidden');
            this.loadHomeData();
        });

        document.getElementById('logout').addEventListener('click', () => {
            window.spotifyApi.logout();
        });

        // Search
        const searchInput = document.getElementById('search-input');
        searchInput.addEventListener('input', (e) => {
            clearTimeout(this.searchDebounce);
            this.searchDebounce = setTimeout(() => {
                this.handleSearch(e.target.value);
            }, 300);
        });

        searchInput.addEventListener('focus', () => {
            document.getElementById('search-container').classList.add('focused');
        });

        // Voice search
        document.getElementById('voice-search').addEventListener('click', () => {
            this.startVoiceSearch();
        });

        // Create playlist
        document.getElementById('create-playlist').addEventListener('click', () => {
            this.createPlaylist();
        });

        // Theme toggle
        document.getElementById('theme-toggle').addEventListener('click', () => {
            this.toggleTheme();
        });

        // Sidebar toggle
        document.getElementById('toggle-sidebar').addEventListener('click', () => {
            document.getElementById('sidebar').classList.toggle('open');
        });

        document.getElementById('close-sidebar').addEventListener('click', () => {
            document.getElementById('sidebar').classList.remove('open');
        });

        // Effects panel
        document.getElementById('effects-btn').addEventListener('click', () => {
            document.getElementById('effects-panel').classList.toggle('hidden');
        });

        document.getElementById('close-effects').addEventListener('click', () => {
            document.getElementById('effects-panel').classList.add('hidden');
        });

        // Queue panel
        document.getElementById('queue-btn').addEventListener('click', () => {
            document.getElementById('queue-panel').classList.toggle('hidden');
            window.player.updateQueueUI();
        });

        document.getElementById('close-queue').addEventListener('click', () => {
            document.getElementById('queue-panel').classList.add('hidden');
        });

        document.getElementById('clear-queue').addEventListener('click', () => {
            window.player.queue = [];
            window.player.updateQueueUI();
        });

        // Lyrics panel
        document.getElementById('lyrics-btn').addEventListener('click', () => {
            this.toggleLyrics();
        });

        document.getElementById('close-lyrics').addEventListener('click', () => {
            document.getElementById('lyrics-panel').classList.add('hidden');
        });

        // Filter tabs
        document.querySelectorAll('.filter-tab').forEach(tab => {
            tab.addEventListener('click', (e) => {
                document.querySelectorAll('.filter-tab').forEach(t => t.classList.remove('active'));
                e.target.classList.add('active');
                // Filter search results
            });
        });

        // Install button
        document.getElementById('install-app').addEventListener('click', () => {
            this.installApp();
        });

        // Keyboard shortcuts
        document.addEventListener('keydown', (e) => {
            if (e.target.tagName === 'INPUT') return;
            
            switch(e.code) {
                case 'Space':
                    e.preventDefault();
                    window.player.togglePlay();
                    break;
                case 'ArrowRight':
                    if (e.ctrlKey) window.player.next();
                    break;
                case 'ArrowLeft':
                    if (e.ctrlKey) window.player.previous();
                    break;
                case 'ArrowUp':
                    if (e.ctrlKey) {
                        const newVol = Math.min(100, window.player.volume + 5);
                        window.player.setVolume(newVol);
                    }
                    break;
                case 'ArrowDown':
                    if (e.ctrlKey) {
                        const newVol = Math.max(0, window.player.volume - 5);
                        window.player.setVolume(newVol);
                    }
                    break;
            }
        });
    }

    loadApp() {
        document.getElementById('loading-screen').style.opacity = '0';
        setTimeout(() => {
            document.getElementById('loading-screen').classList.add('hidden');
            document.getElementById('app').classList.remove('hidden');
            this.loadHomeData();
        }, 500);
    }

    async loadHomeData() {
        // Load recently played
        const recent = JSON.parse(localStorage.getItem('recently_played') || '[]');
        this.renderRecentlyPlayed(recent.slice(0, 6));

        // Load featured playlists from Spotify
        if (window.spotifyApi.accessToken) {
            try {
                const featured = await window.spotifyApi.getFeaturedPlaylists();
                this.renderMadeForYou(featured.playlists.items);
                
                const newReleases = await window.spotifyApi.getNewReleases();
                this.renderTrending(newReleases.albums.items);
            } catch (error) {
                console.error('Failed to load Spotify data:', error);
                // Load mock data
                this.loadMockData();
            }
        } else {
            this.loadMockData();
        }
    }

    loadMockData() {
        // Mock data for demo
        const mockPlaylists = [
            { id: '1', name: 'Discover Weekly', images: [{ url: 'https://via.placeholder.com/300' }], description: 'New music for you' },
            { id: '2', name: 'Release Radar', images: [{ url: 'https://via.placeholder.com/300' }], description: 'New releases' },
            { id: '3', name: 'Daily Mix 1', images: [{ url: 'https://via.placeholder.com/300' }], description: 'Made for you' },
            { id: '4', name: 'Daily Mix 2', images: [{ url: 'https://via.placeholder.com/300' }], description: 'Made for you' }
        ];
        
        this.renderMadeForYou(mockPlaylists);
        this.renderTrending(mockPlaylists);
    }

    renderRecentlyPlayed(tracks) {
        const container = document.getElementById('recently-played');
        if (tracks.length === 0) {
            container.innerHTML = '<p class="empty-state">No recent plays</p>';
            return;
        }
        
        container.innerHTML = tracks.map(track => this.createCardHTML(track, 'track')).join('');
        
        // Add click handlers
        container.querySelectorAll('.card').forEach((card, index) => {
            card.addEventListener('click', () => {
                window.player.playTrack(tracks[index], tracks);
            });
        });
    }

    renderMadeForYou(playlists) {
        const container = document.getElementById('made-for-you');
        container.innerHTML = playlists.map(playlist => this.createCardHTML(playlist, 'playlist')).join('');
        
        container.querySelectorAll('.card').forEach((card, index) => {
            card.addEventListener('click', () => {
                this.openPlaylist(playlists[index]);
            });
        });
    }

    renderTrending(albums) {
        const container = document.getElementById('trending');
        container.innerHTML = albums.map(album => this.createCardHTML(album, 'album')).join('');
        
        container.querySelectorAll('.card').forEach((card, index) => {
            card.addEventListener('click', () => {
                this.openAlbum(albums[index]);
            });
        });
    }

    createCardHTML(item, type) {
        const image = item.images?.[0]?.url || item.album?.images?.[0]?.url || 'https://via.placeholder.com/300';
        const title = item.name;
        const subtitle = type === 'track' 
            ? item.artists?.map(a => a.name).join(', ')
            : item.description || item.artists?.[0]?.name || 'Spotify';
            
        return `
            <div class="card" data-id="${item.id}" data-type="${type}">
                <div class="card-image-wrapper">
                    <img src="${image}" alt="${title}" class="card-image">
                    <button class="card-play-btn">
                        <i class="fas fa-play"></i>
                    </button>
                </div>
                <div class="card-title">${title}</div>
                <div class="card-subtitle">${subtitle}</div>
            </div>
        `;
    }

    async handleSearch(query) {
        if (!query.trim()) {
            document.getElementById('search-results').innerHTML = `
                <div class="empty-state">
                    <i class="fas fa-search"></i>
                    <p>Start typing to search for music</p>
                </div>
            `;
            return;
        }

        if (window.spotifyApi.accessToken) {
            try {
                const results = await window.spotifyApi.search(query);
                this.renderSearchResults(results);
            } catch (error) {
                console.error('Search failed:', error);
            }
        } else {
            // Mock search results
            this.renderMockSearchResults(query);
        }
    }

    renderSearchResults(results) {
        const container = document.getElementById('search-results');
        let html = '';
        
        if (results.tracks?.items?.length) {
            html += '<div class="section"><h3>Songs</h3><div class="tracks-list">';
            html += results.tracks.items.slice(0, 5).map(track => this.createTrackRowHTML(track)).join('');
            html += '</div></div>';
        }
        
        if (results.artists?.items?.length) {
            html += '<div class="section"><h3>Artists</h3><div class="grid-container">';
            html += results.artists.items.slice(0, 4).map(artist => this.createCardHTML(artist, 'artist')).join('');
            html += '</div></div>';
        }
        
        if (results.albums?.items?.length) {
            html += '<div class="section"><h3>Albums</h3><div class="grid-container">';
            html += results.albums.items.slice(0, 4).map(album => this.createCardHTML(album, 'album')).join('');
            html += '</div></div>';
        }
        
        container.innerHTML = html || '<p class="empty-state">No results found</p>';
        
        // Add click handlers
        container.querySelectorAll('.track-row').forEach(row => {
            row.addEventListener('click', () => {
                const trackId = row.dataset.id;
                const track = results.tracks.items.find(t => t.id === trackId);
                if (track) window.player.playTrack(track, results.tracks.items);
            });
        });
    }

    createTrackRowHTML(track, index = 0) {
        return `
            <div class="track-row" data-id="${track.id}">
                <span class="track-number">${index + 1}</span>
                <div class="track-info-small">
                    <img src="${track.album?.images[0]?.url || 'https://via.placeholder.com/40'}" class="track-img-small">
                    <div class="track-details">
                        <div class="track-name-small">${track.name}</div>
                        <div class="track-artist-small">${track.artists.map(a => a.name).join(', ')}</div>
                    </div>
                </div>
                <div class="track-album">${track.album?.name || ''}</div>
                <div class="track-duration">${window.player.formatTime(track.duration_ms / 1000)}</div>
            </div>
        `;
    }

    async openPlaylist(playlist) {
        this.navigateTo('playlist');
        
        // Update header
        document.getElementById('playlist-cover').src = playlist.images[0]?.url || 'https://via.placeholder.com/300';
        document.getElementById('playlist-title').textContent = playlist.name;
        document.getElementById('playlist-description').textContent = playlist.description || '';
        document.getElementById('playlist-owner').textContent = playlist.owner?.display_name || 'Spotify';
        document.getElementById('playlist-songs').textContent = `${playlist.tracks?.total || 0} songs`;
        
        // Load tracks if authenticated
        if (window.spotifyApi.accessToken && playlist.id) {
            try {
                const fullPlaylist = await window.spotifyApi.getPlaylist(playlist.id);
                const tracksContainer = document.getElementById('playlist-tracks');
                tracksContainer.innerHTML = fullPlaylist.tracks.items.map((item, index) => 
                    this.createTrackRowHTML(item.track, index)
                ).join('');
                
                // Add click handlers
                tracksContainer.querySelectorAll('.track-row').forEach((row, index) => {
                    row.addEventListener('click', () => {
                        const tracks = fullPlaylist.tracks.items.map(i => i.track);
                        window.player.playTrack(tracks[index], tracks);
                    });
                });
                
                // Playlist actions
                document.getElementById('playlist-play-btn').onclick = () => {
                    const tracks = fullPlaylist.tracks.items.map(i => i.track);
                    if (tracks.length) window.player.playTrack(tracks[0], tracks);
                };
            } catch (error) {
                console.error('Failed to load playlist:', error);
            }
        }
    }

    navigateTo(view) {
        // Update sidebar
        document.querySelectorAll('.nav-item').forEach(item => {
            item.classList.toggle('active', item.dataset.view === view);
        });
        
        // Show view
        document.querySelectorAll('.view').forEach(v => v.classList.remove('active'));
        
        if (view === 'playlist') {
            document.getElementById('playlist-view').classList.add('active');
        } else {
            const viewElement = document.getElementById(`${view}-view`);
            if (viewElement) viewElement.classList.add('active');
        }
        
        this.currentView = view;
        
        // Close sidebar on mobile
        document.getElementById('sidebar').classList.remove('open');
    }

    loadSidebarPlaylists() {
        const list = document.getElementById('playlists-list');
        list.innerHTML = this.playlists.map(p => `
            <li class="playlist-item" data-id="${p.id}">${p.name}</li>
        `).join('');
        
        // Add click handlers
        list.querySelectorAll('.playlist-item').forEach(item => {
            item.addEventListener('click', () => {
                const playlist = this.playlists.find(p => p.id === item.dataset.id);
                if (playlist) this.openPlaylist(playlist);
            });
        });
    }

    createPlaylist() {
        const name = prompt('Enter playlist name:');
        if (name) {
            const playlist = {
                id: Date.now().toString(),
                name: name,
                images: [{ url: 'https://via.placeholder.com/300' }],
                tracks: { total: 0 }
            };
            this.playlists.push(playlist);
            localStorage.setItem('user_playlists', JSON.stringify(this.playlists));
            this.loadSidebarPlaylists();
            
            // Create on Spotify if authenticated
            if (window.spotifyApi.accessToken) {
                window.spotifyApi.getCurrentUser().then(user => {
                    window.spotifyApi.createPlaylist(user.id, name);
                });
            }
        }
    }

    setupTheme() {
        const savedTheme = localStorage.getItem('theme') || 'dark';
        document.documentElement.setAttribute('data-theme', savedTheme);
        
        const icon = document.querySelector('#theme-toggle i');
        icon.className = savedTheme === 'dark' ? 'fas fa-moon' : 'fas fa-sun';
    }

    toggleTheme() {
        const currentTheme = document.documentElement.getAttribute('data-theme');
        const newTheme = currentTheme === 'dark' ? 'light' : 'dark';
        
        document.documentElement.setAttribute('data-theme', newTheme);
        localStorage.setItem('theme', newTheme);
        
        const icon = document.querySelector('#theme-toggle i');
        icon.className = newTheme === 'dark' ? 'fas fa-moon' : 'fas fa-sun';
    }

    startVoiceSearch() {
        if ('webkitSpeechRecognition' in window) {
            const recognition = new webkitSpeechRecognition();
            recognition.continuous = false;
            recognition.interimResults = false;
            
            recognition.onstart = () => {
                document.getElementById('voice-search').classList.add('active');
            };
            
            recognition.onresult = (event) => {
                const query = event.results[0][0].transcript;
                document.getElementById('search-input').value = query;
                this.handleSearch(query);
            };
            
            recognition.onend = () => {
                document.getElementById('voice-search').classList.remove('active');
            };
            
            recognition.start();
        } else {
            alert('Voice search not supported in this browser');
        }
    }

    toggleLyrics() {
        const panel = document.getElementById('lyrics-panel');
        panel.classList.toggle('hidden');
        
        if (!panel.classList.contains('hidden') && window.player.currentTrack) {
            this.loadLyrics(window.player.currentTrack);
        }
    }

    async loadLyrics(track) {
        const content = document.getElementById('lyrics-content');
        content.innerHTML = '<p class="lyrics-placeholder">Loading lyrics...</p>';
        
        // In a real implementation, fetch from lyrics API
        // For demo, show placeholder
        setTimeout(() => {
            content.innerHTML = `
                <div class="lyrics-line">[Verse 1]</div>
                <div class="lyrics-line">Lyrics would appear here</div>
                <div class="lyrics-line">Synced with playback time</div>
                <div class="lyrics-line active">Currently playing line</div>
                <div class="lyrics-line">Next line of lyrics</div>
            `;
        }, 500);
    }

    installApp() {
        if (window.deferredPrompt) {
            window.deferredPrompt.prompt();
            window.deferredPrompt.userChoice.then(choice => {
                if (choice.outcome === 'accepted') {
                    console.log('App installed');
                }
            });
        } else {
            alert('Install option not available. Add to home screen manually.');
        }
    }

    showToast(message, type = 'success') {
        window.player.showToast(message, type);
    }
}

// Initialize App
window.addEventListener('DOMContentLoaded', () => {
    window.app = new NebulaApp();
});

// Handle PWA install prompt
window.addEventListener('beforeinstallprompt', (e) => {
    window.deferredPrompt = e;
});
