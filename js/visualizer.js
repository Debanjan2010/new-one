// Audio Visualizer using Canvas
class AudioVisualizer {
    constructor() {
        this.canvas = document.getElementById('visualizer');
        this.ctx = this.canvas.getContext('2d');
        this.analyser = null;
        this.dataArray = null;
        this.animationId = null;
        this.isActive = false;
        
        this.resize();
        window.addEventListener('resize', () => this.resize());
    }

    resize() {
        if (this.canvas) {
            this.canvas.width = this.canvas.offsetWidth;
            this.canvas.height = this.canvas.offsetHeight;
        }
    }

    connect(analyser) {
        this.analyser = analyser;
        const bufferLength = analyser.frequencyBinCount;
        this.dataArray = new Uint8Array(bufferLength);
        
        if (!this.isActive) {
            this.start();
        }
    }

    start() {
        this.isActive = true;
        this.draw();
    }

    stop() {
        this.isActive = false;
        if (this.animationId) {
            cancelAnimationFrame(this.animationId);
        }
    }

    draw() {
        if (!this.isActive) return;
        
        this.animationId = requestAnimationFrame(() => this.draw());
        
        if (!this.analyser) return;
        
        this.analyser.getByteFrequencyData(this.dataArray);
        
        const width = this.canvas.width;
        const height = this.canvas.height;
        const barWidth = (width / this.dataArray.length) * 2.5;
        let barHeight;
        let x = 0;
        
        this.ctx.clearRect(0, 0, width, height);
        
        // Create gradient
        const gradient = this.ctx.createLinearGradient(0, height, 0, 0);
        gradient.addColorStop(0, '#1db954');
        gradient.addColorStop(0.5, '#1ed760');
        gradient.addColorStop(1, '#ffffff');
        
        this.ctx.fillStyle = gradient;
        
        for (let i = 0; i < this.dataArray.length; i++) {
            barHeight = (this.dataArray[i] / 255) * height;
            
            // Smooth animation
            barHeight = Math.max(barHeight * 0.8, 2);
            
            this.ctx.fillRect(x, height - barHeight, barWidth, barHeight);
            
            x += barWidth + 1;
        }
        
        // Draw circular visualizer overlay
        this.drawCircularVisualizer();
    }

    drawCircularVisualizer() {
        const centerX = this.canvas.width / 2;
        const centerY = this.canvas.height / 2;
        const radius = Math.max(0, Math.min(centerX, centerY) - 20);
        
        this.ctx.beginPath();
        this.ctx.arc(centerX, centerY, radius, 0, 2 * Math.PI);
        this.ctx.strokeStyle = 'rgba(29, 185, 84, 0.2)';
        this.ctx.stroke();
        
        // Draw frequency bars in circle
        const bars = 60;
        const step = (2 * Math.PI) / bars;
        
        for (let i = 0; i < bars; i++) {
            const value = this.dataArray ? this.dataArray[i % this.dataArray.length] : 0;
            const barHeight = (value / 255) * 30;
            const angle = i * step;
            
            const x1 = centerX + Math.cos(angle) * radius;
            const y1 = centerY + Math.sin(angle) * radius;
            const x2 = centerX + Math.cos(angle) * (radius + barHeight);
            const y2 = centerY + Math.sin(angle) * (radius + barHeight);
            
            this.ctx.beginPath();
            this.ctx.moveTo(x1, y1);
            this.ctx.lineTo(x2, y2);
            this.ctx.strokeStyle = `hsl(${120 + (value / 255) * 60}, 100%, 50%)`;
            this.ctx.lineWidth = 2;
            this.ctx.stroke();
        }
    }
}

// Initialize visualizer
window.visualizer = new AudioVisualizer();
