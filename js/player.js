// YouTube Player Integration for audio playback
class MusicPlayer {
    constructor() {
        this.youtubePlayer = null;
        this.currentTrack = null;
        this.queue = [];
        this.currentQueueIndex = 0;
        this.isPlaying = false;
        this.isShuffling = false;
        this.repeatMode = 'off'; // 'off', 'all', 'one'
        this.volume = 80;
        this.progress = 0;
        this.duration = 0;
        this.updateInterval = null;
        this.audioContext = null;
        this.analyser = null;
        this.source = null;
        this.effects = {
            bass: 0,
            reverb: 0,
            speed: 1,
            crossfade: 0
        };

        this.initialize();
    }

    initialize() {
        // Initialize YouTube Player API
        window.onYouTubeIframeAPIReady = () => this.initYouTubePlayer();
        
        // Setup event listeners
        this.setupEventListeners();
        
        // Setup audio context for effects
        this.initAudioContext();
    }

    initYouTubePlayer() {
        this.youtubePlayer = new YT.Player('youtube-player', {
            height: '0',
            width: '0',
            playerVars: {
                autoplay: 0,
                controls: 0,
                disablekb: 1,
                fs: 0,
                modestbranding: 1,
                rel: 0
            },
            events: {
                onReady: () => {
                    console.log('YouTube Player Ready');
                    this.setVolume(this.volume);
                },
                onStateChange: (event) => this.handleStateChange(event)
            }
        });
    }

    initAudioContext() {
        try {
            this.audioContext = new (window.AudioContext || window.webkitAudioContext)();
            this.analyser = this.audioContext.createAnalyser();
            this.analyser.fftSize = 256;
            
            // Connect to visualizer if available
            if (window.visualizer) {
                window.visualizer.connect(this.analyser);
            }
        } catch (e) {
            console.warn('Web Audio API not supported');
        }
    }

    setupEventListeners() {
        // Play/Pause
        document.getElementById('play-pause-btn').addEventListener('click', () => this.togglePlay());
        
        // Next/Previous
        document.getElementById('next-btn').addEventListener('click', () => this.next());
        document.getElementById('prev-btn').addEventListener('click', () => this.previous());
        
        // Shuffle
        document.getElementById('shuffle-btn').addEventListener('click', () => this.toggleShuffle());
        
        // Repeat
        document.getElementById('repeat-btn').addEventListener('click', () => this.toggleRepeat());
        
        // Progress
        const seekSlider = document.getElementById('seek-slider');
        seekSlider.addEventListener('input', (e) => this.seek(e.target.value));
        
        // Volume
        const volumeSlider = document.getElementById('volume-slider');
        volumeSlider.addEventListener('input', (e) => this.setVolume(e.target.value));
        
        // Mute
        document.getElementById('mute-btn').addEventListener('click', () => this.toggleMute());
    }

    async playTrack(track, queue = []) {
        if (!track) return;

        this.currentTrack = track;
        this.queue = queue.length > 0 ? queue : [track];
        this.currentQueueIndex = this.queue.findIndex(t => t.id === track.id);
        if (this.currentQueueIndex === -1) this.currentQueueIndex = 0;

        // Update UI
        this.updateNowPlayingUI();
        
        // Search YouTube for the track
        const searchQuery = `${track.name} ${track.artists.map(a => a.name).join(' ')} official audio`;
        
        try {
            // Use YouTube Data API to search (in real implementation)
            // For now, simulate with loading state
            this.showLoadingState();
            
            // In a real implementation, you'd fetch from YouTube API here
            // For demo purposes, we'll simulate playback
            setTimeout(() => {
                this.hideLoadingState();
                this.startPlayback();
            }, 1000);
            
        } catch (error) {
            console.error('Failed to load track:', error);
            this.showError('Failed to load track');
        }

        // Update media session
        this.updateMediaSession();
        
        // Add to recently played
        this.addToRecentlyPlayed(track);
    }

    startPlayback() {
        if (!this.youtubePlayer || !this.youtubePlayer.playVideo) return;
        
        // In real implementation, load YouTube video ID
        // this.youtubePlayer.loadVideoById(videoId);
        // this.youtubePlayer.playVideo();
        
        this.isPlaying = true;
        this.updatePlayButton();
        this.startProgressUpdate();
        
        // Trigger event
        window.dispatchEvent(new CustomEvent('trackChange', { detail: this.currentTrack }));
    }

    togglePlay() {
        if (!this.currentTrack) return;
        
        if (this.isPlaying) {
            this.pause();
        } else {
            this.play();
        }
    }

    play() {
        if (this.youtubePlayer && this.youtubePlayer.playVideo) {
            this.youtubePlayer.playVideo();
        }
        this.isPlaying = true;
        this.updatePlayButton();
        this.startProgressUpdate();
    }

    pause() {
        if (this.youtubePlayer && this.youtubePlayer.pauseVideo) {
            this.youtubePlayer.pauseVideo();
        }
        this.isPlaying = false;
        this.updatePlayButton();
        this.stopProgressUpdate();
    }

    next() {
        if (this.queue.length === 0) return;
        
        let nextIndex;
        
        if (this.isShuffling) {
            nextIndex = Math.floor(Math.random() * this.queue.length);
        } else {
            nextIndex = this.currentQueueIndex + 1;
            if (nextIndex >= this.queue.length) {
                if (this.repeatMode === 'all') {
                    nextIndex = 0;
                } else {
                    return; // End of queue
                }
            }
        }
        
        this.currentQueueIndex = nextIndex;
        this.playTrack(this.queue[nextIndex], this.queue);
    }

    previous() {
        if (this.currentQueueIndex > 0) {
            this.currentQueueIndex--;
            this.playTrack(this.queue[this.currentQueueIndex], this.queue);
        }
    }

    toggleShuffle() {
        this.isShuffling = !this.isShuffling;
        const btn = document.getElementById('shuffle-btn');
        btn.classList.toggle('active', this.isShuffling);
        this.showToast(`Shuffle ${this.isShuffling ? 'on' : 'off'}`);
    }

    toggleRepeat() {
        const modes = ['off', 'all', 'one'];
        const currentIndex = modes.indexOf(this.repeatMode);
        this.repeatMode = modes[(currentIndex + 1) % modes.length];
        
        const btn = document.getElementById('repeat-btn');
        const icon = btn.querySelector('i');
        
        // Update icon based on mode
        if (this.repeatMode === 'one') {
            icon.className = 'fas fa-redo-alt';
            btn.classList.add('active');
        } else if (this.repeatMode === 'all') {
            icon.className = 'fas fa-redo';
            btn.classList.add('active');
        } else {
            icon.className = 'fas fa-redo';
            btn.classList.remove('active');
        }
        
        this.showToast(`Repeat: ${this.repeatMode}`);
    }

    seek(percent) {
        if (!this.duration || !this.youtubePlayer) return;
        
        const seconds = (percent / 100) * this.duration;
        this.youtubePlayer.seekTo(seconds, true);
        this.progress = seconds;
        this.updateProgressUI();
    }

    setVolume(value) {
        this.volume = value;
        if (this.youtubePlayer && this.youtubePlayer.setVolume) {
            this.youtubePlayer.setVolume(value);
        }
        this.updateVolumeUI();
        localStorage.setItem('player_volume', value);
    }

    toggleMute() {
        if (this.volume === 0) {
            this.setVolume(localStorage.getItem('player_volume') || 80);
        } else {
            localStorage.setItem('player_volume', this.volume);
            this.setVolume(0);
        }
    }

    handleStateChange(event) {
        // YT.PlayerState.ENDED = 0
        // YT.PlayerState.PLAYING = 1
        // YT.PlayerState.PAUSED = 2
        
        if (event.data === YT.PlayerState.ENDED) {
            if (this.repeatMode === 'one') {
                this.youtubePlayer.playVideo();
            } else {
                this.next();
            }
        } else if (event.data === YT.PlayerState.PLAYING) {
            this.duration = this.youtubePlayer.getDuration();
            document.getElementById('total-time').textContent = this.formatTime(this.duration);
        }
    }

    startProgressUpdate() {
        this.updateInterval = setInterval(() => {
            if (this.youtubePlayer && this.youtubePlayer.getCurrentTime) {
                this.progress = this.youtubePlayer.getCurrentTime();
                this.updateProgressUI();
            }
        }, 1000);
    }

    stopProgressUpdate() {
        if (this.updateInterval) {
            clearInterval(this.updateInterval);
            this.updateInterval = null;
        }
    }

    updateProgressUI() {
        const percent = this.duration ? (this.progress / this.duration) * 100 : 0;
        document.getElementById('progress-bar').style.width = `${percent}%`;
        document.getElementById('seek-slider').value = percent;
        document.getElementById('current-time').textContent = this.formatTime(this.progress);
    }

    updateVolumeUI() {
        document.getElementById('volume-bar').style.width = `${this.volume}%`;
        document.getElementById('volume-slider').value = this.volume;
        
        const muteBtn = document.getElementById('mute-btn');
        const icon = muteBtn.querySelector('i');
        
        if (this.volume === 0) {
            icon.className = 'fas fa-volume-mute';
        } else if (this.volume < 50) {
            icon.className = 'fas fa-volume-down';
        } else {
            icon.className = 'fas fa-volume-up';
        }
    }

    updatePlayButton() {
        const btn = document.getElementById('play-pause-btn');
        const icon = btn.querySelector('i');
        icon.className = this.isPlaying ? 'fas fa-pause' : 'fas fa-play';
    }

    updateNowPlayingUI() {
        if (!this.currentTrack) return;
        
        const img = document.getElementById('now-playing-img');
        const trackName = document.getElementById('track-name');
        const artistName = document.getElementById('artist-name');
        const likeBtn = document.getElementById('like-track');
        
        img.src = this.currentTrack.album?.images[0]?.url || 'https://via.placeholder.com/56';
        trackName.textContent = this.currentTrack.name;
        artistName.textContent = this.currentTrack.artists.map(a => a.name).join(', ');
        
        // Update like button state
        this.checkIfLiked(this.currentTrack.id).then(isLiked => {
            likeBtn.classList.toggle('liked', isLiked);
            likeBtn.querySelector('i').className = isLiked ? 'fas fa-heart' : 'far fa-heart';
        });
        
        // Update document title
        document.title = `${this.currentTrack.name} • ${this.currentTrack.artists[0].name}`;
        
        // Update media session
        if ('mediaSession' in navigator) {
            navigator.mediaSession.metadata = new MediaMetadata({
                title: this.currentTrack.name,
                artist: this.currentTrack.artists.map(a => a.name).join(', '),
                album: this.currentTrack.album?.name || '',
                artwork: this.currentTrack.album?.images.map(img => ({
                    src: img.url,
                    sizes: `${img.height}x${img.width}`,
                    type: 'image/jpeg'
                }))
            });
        }
    }

    updateMediaSession() {
        if ('mediaSession' in navigator) {
            navigator.mediaSession.setActionHandler('play', () => this.play());
            navigator.mediaSession.setActionHandler('pause', () => this.pause());
            navigator.mediaSession.setActionHandler('previoustrack', () => this.previous());
            navigator.mediaSession.setActionHandler('nexttrack', () => this.next());
            navigator.mediaSession.setActionHandler('seekbackward', (details) => {
                this.seek(Math.max(0, this.progress - (details.seekOffset || 10)));
            });
            navigator.mediaSession.setActionHandler('seekforward', (details) => {
                this.seek(Math.min(this.duration, this.progress + (details.seekOffset || 10)));
            });
        }
    }

    async checkIfLiked(trackId) {
        try {
            if (window.spotifyApi && window.spotifyApi.accessToken) {
                const result = await window.spotifyApi.checkSavedTracks([trackId]);
                return result[0];
            }
        } catch (error) {
            console.error('Failed to check liked status:', error);
        }
        return false;
    }

    addToRecentlyPlayed(track) {
        let recent = JSON.parse(localStorage.getItem('recently_played') || '[]');
        recent = recent.filter(t => t.id !== track.id);
        recent.unshift(track);
        if (recent.length > 50) recent = recent.slice(0, 50);
        localStorage.setItem('recently_played', JSON.stringify(recent));
    }

    toggleLike() {
        if (!this.currentTrack) return;
        
        const likeBtn = document.getElementById('like-track');
        const isLiked = likeBtn.classList.contains('liked');
        
        if (window.spotifyApi && window.spotifyApi.accessToken) {
            if (isLiked) {
                window.spotifyApi.removeSavedTracks([this.currentTrack.id]);
                likeBtn.classList.remove('liked');
                likeBtn.querySelector('i').className = 'far fa-heart';
                this.showToast('Removed from liked songs');
            } else {
                window.spotifyApi.saveTracks([this.currentTrack.id]);
                likeBtn.classList.add('liked');
                likeBtn.querySelector('i').className = 'fas fa-heart';
                this.showToast('Added to liked songs');
            }
        }
    }

    addToQueue(track) {
        this.queue.push(track);
        this.showToast('Added to queue');
        this.updateQueueUI();
    }

    removeFromQueue(index) {
        this.queue.splice(index, 1);
        if (index < this.currentQueueIndex) {
            this.currentQueueIndex--;
        }
        this.updateQueueUI();
    }

    updateQueueUI() {
        const currentQueueItem = document.getElementById('current-queue-item');
        const upNextList = document.getElementById('up-next-list');
        
        if (this.currentTrack) {
            currentQueueItem.innerHTML = this.createQueueItemHTML(this.currentTrack, true);
        }
        
        const upNext = this.queue.slice(this.currentQueueIndex + 1);
        upNextList.innerHTML = upNext.map((track, index) => 
            this.createQueueItemHTML(track, false, this.currentQueueIndex + 1 + index)
        ).join('');
    }

    createQueueItemHTML(track, isCurrent, index) {
        return `
            <div class="queue-item ${isCurrent ? 'current' : ''}" data-index="${index}">
                <img src="${track.album?.images[0]?.url || 'https://via.placeholder.com/40'}" alt="${track.name}">
                <div class="queue-item-info">
                    <div class="queue-item-title">${track.name}</div>
                    <div class="queue-item-artist">${track.artists.map(a => a.name).join(', ')}</div>
                </div>
                ${!isCurrent ? `<button class="btn-icon" onclick="window.player.removeFromQueue(${index})"><i class="fas fa-times"></i></button>` : ''}
            </div>
        `;
    }

    setPlaybackSpeed(speed) {
        if (this.youtubePlayer && this.youtubePlayer.setPlaybackRate) {
            this.youtubePlayer.setPlaybackRate(parseFloat(speed));
        }
        this.effects.speed = speed;
    }

    // Effects integration
    applyBassBoost(amount) {
        // Implementation using Web Audio API filters
        this.effects.bass = amount;
    }

    applyReverb(amount) {
        this.effects.reverb = amount;
    }

    formatTime(seconds) {
        if (!seconds || isNaN(seconds)) return '0:00';
        const mins = Math.floor(seconds / 60);
        const secs = Math.floor(seconds % 60);
        return `${mins}:${secs.toString().padStart(2, '0')}`;
    }

    showLoadingState() {
        document.getElementById('play-pause-btn').classList.add('loading');
    }

    hideLoadingState() {
        document.getElementById('play-pause-btn').classList.remove('loading');
    }

    showError(message) {
        this.showToast(message, 'error');
    }

    showToast(message, type = 'success') {
        const container = document.getElementById('toast-container');
        const toast = document.createElement('div');
        toast.className = `toast ${type}`;
        toast.textContent = message;
        container.appendChild(toast);
        
        setTimeout(() => {
            toast.remove();
        }, 3000);
    }
}

// Initialize player
window.player = new MusicPlayer();

// Like button handler
document.getElementById('like-track').addEventListener('click', () => window.player.toggleLike());
