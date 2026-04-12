// Advanced Audio Effects using Web Audio API
class AudioEffects {
    constructor() {
        this.audioContext = null;
        this.source = null;
        this.gainNode = null;
        this.analyser = null;
        this.filters = [];
        this.convolver = null;
        this.panner = null;
        this.compressor = null;
        
        this.initialize();
    }

    initialize() {
        // Create audio context
        this.audioContext = new (window.AudioContext || window.webkitAudioContext)();
        
        // Create nodes
        this.gainNode = this.audioContext.createGain();
        this.analyser = this.audioContext.createAnalyser();
        this.analyser.fftSize = 2048;
        
        // Create equalizer bands
        this.createEqualizer();
        
        // Create convolver for reverb
        this.convolver = this.audioContext.createConvolver();
        this.createReverbImpulse();
        
        // Create compressor for dynamics
        this.compressor = this.audioContext.createDynamicsCompressor();
        
        // Connect nodes
        this.connectNodes();
        
        // Setup UI listeners
        this.setupUIListeners();
    }

    createEqualizer() {
        const frequencies = [60, 170, 310, 600, 1000, 3000, 6000, 12000, 14000, 16000];
        this.filters = frequencies.map(freq => {
            const filter = this.audioContext.createBiquadFilter();
            filter.type = 'peaking';
            filter.frequency.value = freq;
            filter.gain.value = 0;
            filter.Q.value = 1;
            return filter;
        });
    }

    connectNodes() {
        // Chain: Source -> EQ Filters -> Compressor -> Gain -> Convolver -> Analyser -> Destination
        let lastNode = this.gainNode;
        
        this.filters.forEach(filter => {
            lastNode.connect(filter);
            lastNode = filter;
        });
        
        lastNode.connect(this.compressor);
        this.compressor.connect(this.gainNode);
        this.gainNode.connect(this.convolver);
        this.convolver.connect(this.analyser);
        this.analyser.connect(this.audioContext.destination);
    }

    createReverbImpulse() {
        // Generate impulse response for reverb
        const rate = this.audioContext.sampleRate;
        const length = rate * 2; // 2 seconds
        const decay = 2.0;
        const impulse = this.audioContext.createBuffer(2, length, rate);
        
        for (let channel = 0; channel < 2; channel++) {
            const channelData = impulse.getChannelData(channel);
            for (let i = 0; i < length; i++) {
                const n = i / length;
                channelData[i] = (Math.random() * 2 - 1) * Math.pow(1 - n, decay);
            }
        }
        
        this.convolver.buffer = impulse;
    }

    setupUIListeners() {
        // EQ Sliders
        document.querySelectorAll('.eq-slider').forEach((slider, index) => {
            slider.addEventListener('input', (e) => {
                this.setEQGain(index, parseFloat(e.target.value));
            });
        });

        // EQ Presets
        document.querySelectorAll('.eq-preset').forEach(btn => {
            btn.addEventListener('click', (e) => {
                this.applyEQPreset(e.target.dataset.preset);
            });
        });

        // Effects
        document.getElementById('bass-boost').addEventListener('input', (e) => {
            this.setBassBoost(parseFloat(e.target.value));
        });

        document.getElementById('reverb').addEventListener('input', (e) => {
            this.setReverb(parseFloat(e.target.value) / 100);
        });

        document.getElementById('spatial').addEventListener('input', (e) => {
            this.setSpatial(parseFloat(e.target.value) / 100);
        });

        document.getElementById('crossfade').addEventListener('input', (e) => {
            localStorage.setItem('crossfade', e.target.value);
        });

        // Speed controls
        document.querySelectorAll('.speed-btn').forEach(btn => {
            btn.addEventListener('click', (e) => {
                const speed = e.target.dataset.speed;
                this.setPlaybackSpeed(speed);
                document.querySelectorAll('.speed-btn').forEach(b => b.classList.remove('active'));
                e.target.classList.add('active');
            });
        });
    }

    setEQGain(bandIndex, gain) {
        if (this.filters[bandIndex]) {
            this.filters[bandIndex].gain.value = gain;
        }
    }

    applyEQPreset(preset) {
        const presets = {
            flat: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
            bass: [8, 6, 4, 2, 0, 0, 0, 0, 0, 0],
            vocal: [0, 0, 0, 2, 4, 4, 2, 0, 0, 0],
            treble: [0, 0, 0, 0, 0, 2, 4, 6, 8, 8]
        };

        const values = presets[preset] || presets.flat;
        values.forEach((gain, index) => {
            this.setEQGain(index, gain);
            const slider = document.querySelector(`.eq-slider[data-freq="${[60, 170, 310, 600, 1000, 3000, 6000, 12000, 14000, 16000][index]}"]`);
            if (slider) slider.value = gain;
        });
    }

    setBassBoost(amount) {
        // Boost low frequencies
        if (this.filters[0]) {
            this.filters[0].gain.value = amount / 5;
        }
        if (this.filters[1]) {
            this.filters[1].gain.value = amount / 8;
        }
    }

    setReverb(amount) {
        // Mix dry/wet signal
        const wetGain = this.audioContext.createGain();
        const dryGain = this.audioContext.createGain();
        
        wetGain.gain.value = amount;
        dryGain.gain.value = 1 - amount;
        
        // Reconnect with reverb mix
        // Simplified - in real implementation, use proper wet/dry mixing
    }

    setSpatial(amount) {
        if (!this.panner) {
            this.panner = this.audioContext.createStereoPanner();
        }
        // Simulate 3D audio positioning
        this.panner.pan.value = amount * 2 - 1; // -1 to 1
    }

    setPlaybackSpeed(speed) {
        if (window.player && window.player.youtubePlayer) {
            window.player.setPlaybackSpeed(speed);
        }
    }

    // Crossfade between tracks
    async crossfadeTo(nextTrack, duration = 5) {
        const currentGain = this.audioContext.createGain();
        const nextGain = this.audioContext.createGain();
        
        currentGain.gain.setValueAtTime(1, this.audioContext.currentTime);
        currentGain.gain.exponentialRampToValueAtTime(0.01, this.audioContext.currentTime + duration);
        
        nextGain.gain.setValueAtTime(0.01, this.audioContext.currentTime);
        nextGain.gain.exponentialRampToValueAtTime(1, this.audioContext.currentTime + duration);
        
        // Play next track after crossfade
        setTimeout(() => {
            window.player.playTrack(nextTrack);
        }, duration * 1000);
    }

    getAnalyserData() {
        const bufferLength = this.analyser.frequencyBinCount;
        const dataArray = new Uint8Array(bufferLength);
        this.analyser.getByteFrequencyData(dataArray);
        return dataArray;
    }

    // Connect to audio source (YouTube player in this case)
    connectSource(mediaElement) {
        if (this.source) {
            this.source.disconnect();
        }
        
        this.source = this.audioContext.createMediaElementSource(mediaElement);
        this.source.connect(this.gainNode);
    }
}

// Initialize effects
window.audioEffects = new AudioEffects();
