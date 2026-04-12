// Spotify API Configuration
const SPOTIFY_CONFIG = {
    CLIENT_ID: 'YOUR_SPOTIFY_CLIENT_ID',
    REDIRECT_URI: window.location.origin + window.location.pathname,
    AUTH_ENDPOINT: 'https://accounts.spotify.com/authorize',
    API_ENDPOINT: 'https://api.spotify.com/v1',
    SCOPES: [
        'user-read-private',
        'user-read-email',
        'user-library-read',
        'user-library-modify',
        'playlist-read-private',
        'playlist-modify-private',
        'playlist-modify-public',
        'user-read-playback-state',
        'user-modify-playback-state',
        'user-read-currently-playing',
        'user-read-recently-played',
        'streaming'
    ]
};

class SpotifyAPI {
    constructor() {
        this.accessToken = null;
        this.refreshToken = null;
        this.tokenExpiry = null;
        this.initialize();
    }

    initialize() {
        // Check for existing token
        this.accessToken = localStorage.getItem('spotify_access_token');
        this.refreshToken = localStorage.getItem('spotify_refresh_token');
        const expiry = localStorage.getItem('spotify_token_expiry');
        
        if (expiry) {
            this.tokenExpiry = new Date(expiry);
            if (this.tokenExpiry < new Date()) {
                this.refreshAccessToken();
            }
        }

        // Handle callback if present
        if (window.location.hash) {
            this.handleAuthCallback();
        }
    }

    handleAuthCallback() {
        const params = new URLSearchParams(window.location.hash.substring(1));
        this.accessToken = params.get('access_token');
        this.refreshToken = params.get('refresh_token');
        const expiresIn = params.get('expires_in');

        if (this.accessToken) {
            const expiry = new Date();
            expiry.setSeconds(expiry.getSeconds() + parseInt(expiresIn));
            this.tokenExpiry = expiry;

            localStorage.setItem('spotify_access_token', this.accessToken);
            localStorage.setItem('spotify_refresh_token', this.refreshToken);
            localStorage.setItem('spotify_token_expiry', expiry.toISOString());

            // Clean URL
            window.history.replaceState({}, document.title, window.location.pathname);
            
            // Show app
            document.getElementById('auth-modal').classList.add('hidden');
            document.getElementById('app').classList.remove('hidden');
            
            // Load user data
            this.getCurrentUser().then(user => {
                if (user) {
                    document.getElementById('user-avatar').src = user.images[0]?.url || 'https://via.placeholder.com/32';
                    window.app.loadHomeData();
                }
            });
        }
    }

    authorize() {
        const params = new URLSearchParams({
            client_id: SPOTIFY_CONFIG.CLIENT_ID,
            response_type: 'token',
            redirect_uri: SPOTIFY_CONFIG.REDIRECT_URI,
            scope: SPOTIFY_CONFIG.SCOPES.join(' '),
            show_dialog: 'true'
        });
        
        window.location.href = `${SPOTIFY_CONFIG.AUTH_ENDPOINT}?${params.toString()}`;
    }

    async refreshAccessToken() {
        if (!this.refreshToken) {
            this.authorize();
            return;
        }

        try {
            const response = await fetch('https://accounts.spotify.com/api/token', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/x-www-form-urlencoded',
                    'Authorization': 'Basic ' + btoa(SPOTIFY_CONFIG.CLIENT_ID + ':')
                },
                body: new URLSearchParams({
                    grant_type: 'refresh_token',
                    refresh_token: this.refreshToken
                })
            });

            const data = await response.json();
            this.accessToken = data.access_token;
            const expiry = new Date();
            expiry.setSeconds(expiry.getSeconds() + data.expires_in);
            this.tokenExpiry = expiry;

            localStorage.setItem('spotify_access_token', this.accessToken);
            localStorage.setItem('spotify_token_expiry', expiry.toISOString());
        } catch (error) {
            console.error('Token refresh failed:', error);
            this.authorize();
        }
    }

    async makeRequest(endpoint, options = {}) {
        if (!this.accessToken) {
            throw new Error('No access token');
        }

        if (this.tokenExpiry && this.tokenExpiry < new Date()) {
            await this.refreshAccessToken();
        }

        const url = `${SPOTIFY_CONFIG.API_ENDPOINT}${endpoint}`;
        const response = await fetch(url, {
            ...options,
            headers: {
                'Authorization': `Bearer ${this.accessToken}`,
                'Content-Type': 'application/json',
                ...options.headers
            }
        });

        if (!response.ok) {
            if (response.status === 401) {
                this.refreshAccessToken();
            }
            throw new Error(`API Error: ${response.status}`);
        }

        return response.json();
    }

    // User Data
    async getCurrentUser() {
        try {
            return await this.makeRequest('/me');
        } catch (error) {
            console.error('Failed to get user:', error);
            return null;
        }
    }

    // Search
    async search(query, types = ['track', 'artist', 'album', 'playlist'], limit = 20) {
        const params = new URLSearchParams({
            q: query,
            type: types.join(','),
            limit: limit
        });
        return this.makeRequest(`/search?${params.toString()}`);
    }

    // Browse
    async getFeaturedPlaylists(limit = 10) {
        return this.makeRequest(`/browse/featured-playlists?limit=${limit}`);
    }

    async getCategories(limit = 20) {
        return this.makeRequest(`/browse/categories?limit=${limit}`);
    }

    async getNewReleases(limit = 20) {
        return this.makeRequest(`/browse/new-releases?limit=${limit}`);
    }

    // Playlists
    async getUserPlaylists(limit = 50) {
        return this.makeRequest(`/me/playlists?limit=${limit}`);
    }

    async getPlaylist(playlistId) {
        return this.makeRequest(`/playlists/${playlistId}`);
    }

    async createPlaylist(userId, name, description = '', isPublic = false) {
        return this.makeRequest(`/users/${userId}/playlists`, {
            method: 'POST',
            body: JSON.stringify({
                name,
                description,
                public: isPublic
            })
        });
    }

    async addTracksToPlaylist(playlistId, uris) {
        return this.makeRequest(`/playlists/${playlistId}/tracks`, {
            method: 'POST',
            body: JSON.stringify({ uris })
        });
    }

    // Tracks
    async getTrack(trackId) {
        return this.makeRequest(`/tracks/${trackId}`);
    }

    async getSeveralTracks(trackIds) {
        return this.makeRequest(`/tracks?ids=${trackIds.join(',')}`);
    }

    // Albums
    async getAlbum(albumId) {
        return this.makeRequest(`/albums/${albumId}`);
    }

    async getAlbumTracks(albumId) {
        return this.makeRequest(`/albums/${albumId}/tracks`);
    }

    // Artists
    async getArtist(artistId) {
        return this.makeRequest(`/artists/${artistId}`);
    }

    async getArtistTopTracks(artistId) {
        return this.makeRequest(`/artists/${artistId}/top-tracks?market=US`);
    }

    // User Library
    async getSavedTracks(limit = 20, offset = 0) {
        return this.makeRequest(`/me/tracks?limit=${limit}&offset=${offset}`);
    }

    async saveTracks(trackIds) {
        return this.makeRequest(`/me/tracks`, {
            method: 'PUT',
            body: JSON.stringify({ ids: trackIds })
        });
    }

    async removeSavedTracks(trackIds) {
        return this.makeRequest(`/me/tracks`, {
            method: 'DELETE',
            body: JSON.stringify({ ids: trackIds })
        });
    }

    async checkSavedTracks(trackIds) {
        return this.makeRequest(`/me/tracks/contains?ids=${trackIds.join(',')}`);
    }

    // Recently Played
    async getRecentlyPlayed(limit = 20) {
        return this.makeRequest(`/me/player/recently-played?limit=${limit}`);
    }

    // Recommendations
    async getRecommendations(seedTracks = [], seedArtists = [], seedGenres = [], limit = 20) {
        const params = new URLSearchParams({
            limit: limit
        });
        
        if (seedTracks.length) params.append('seed_tracks', seedTracks.join(','));
        if (seedArtists.length) params.append('seed_artists', seedArtists.join(','));
        if (seedGenres.length) params.append('seed_genres', seedGenres.join(','));
        
        return this.makeRequest(`/recommendations?${params.toString()}`);
    }

    // Player
    async getPlaybackState() {
        try {
            return await this.makeRequest('/me/player');
        } catch (error) {
            return null;
        }
    }

    async play(contextUri = null, uris = null, offset = null) {
        const body = {};
        if (contextUri) body.context_uri = contextUri;
        if (uris) body.uris = uris;
        if (offset) body.offset = { position: offset };

        return this.makeRequest('/me/player/play', {
            method: 'PUT',
            body: JSON.stringify(body)
        });
    }

    async pause() {
        return this.makeRequest('/me/player/pause', { method: 'PUT' });
    }

    async next() {
        return this.makeRequest('/me/player/next', { method: 'POST' });
    }

    async previous() {
        return this.makeRequest('/me/player/previous', { method: 'POST' });
    }

    async seek(positionMs) {
        return this.makeRequest(`/me/player/seek?position_ms=${positionMs}`, { method: 'PUT' });
    }

    async setVolume(volumePercent) {
        return this.makeRequest(`/me/player/volume?volume_percent=${volumePercent}`, { method: 'PUT' });
    }

    async setRepeatMode(state) {
        return this.makeRequest(`/me/player/repeat?state=${state}`, { method: 'PUT' });
    }

    async setShuffle(state) {
        return this.makeRequest(`/me/player/shuffle?state=${state}`, { method: 'PUT' });
    }

    // Logout
    logout() {
        localStorage.removeItem('spotify_access_token');
        localStorage.removeItem('spotify_refresh_token');
        localStorage.removeItem('spotify_token_expiry');
        this.accessToken = null;
        this.refreshToken = null;
        window.location.reload();
    }
}

// Initialize API
window.spotifyApi = new SpotifyAPI();
