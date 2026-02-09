class SnippingTool {
  constructor() {
    this.canvas = null;
    this.ctx = null;
    this.isDrawing = false;
    this.startX = 0;
    this.startY = 0;
    this.currentX = 0;
    this.currentY = 0;
    this.shadowRoot = null;
    this.init();
  }

  init() {
    this.createShadowContainer();
    this.renderSavedHighlights();
    this.setupObserver();
    this.setupStorageListener();
  }

  createShadowContainer() {
    const host = document.createElement('div');
    host.id = 'snipping-tool-highlights-host';
    host.style.position = 'absolute';
    host.style.top = '0';
    host.style.left = '0';
    host.style.width = '100%';
    host.style.height = '100%';
    host.style.pointerEvents = 'none';
    host.style.zIndex = '2147483646';
    document.body.appendChild(host);
    this.shadowRoot = host.attachShadow({ mode: 'open' });
  }

  setupObserver() {
    const observer = new ResizeObserver(() => {
      this.renderSavedHighlights();
    });
    observer.observe(document.body);
  }

  setupStorageListener() {
    chrome.storage.onChanged.addListener((changes, areaName) => {
      if (areaName === 'local' && changes.highlights) {
        this.renderSavedHighlights();
      }
    });
  }

  async renderSavedHighlights() {
    chrome.storage.local.get({ highlights: [] }, (result) => {
      const currentUrl = window.location.href;
      const highlights = result.highlights.filter(h => h.url === currentUrl);
      
      this.shadowRoot.innerHTML = '';

      const style = document.createElement('style');
      style.textContent = `
        .highlight {
          position: absolute;
          pointer-events: none;
          box-sizing: border-box;
          transition: all 0.2s;
        }
        .flash {
          opacity: 1 !important;
          border: 2px solid #fff;
          box-shadow: 0 0 15px rgba(255, 255, 255, 0.8);
          z-index: 2147483647;
        }
        @keyframes pulse {
          0% { transform: scale(1); }
          50% { transform: scale(1.02); }
          100% { transform: scale(1); }
        }
        .pulse { animation: pulse 0.5s infinite; }
      `;
      this.shadowRoot.appendChild(style);

      highlights.forEach(h => {
        const div = document.createElement('div');
        div.className = 'highlight';
        div.id = `highlight-${h.id}`;
        div.style.top = `${h.top}%`;
        div.style.left = `${h.left}%`;
        div.style.width = `${h.width}%`;
        div.style.height = `${h.height}%`;
        div.style.backgroundColor = h.color || 'rgba(255, 255, 0, 0.3)';
        this.shadowRoot.appendChild(div);
      });
    });
  }

  flashHighlight(id) {
    const el = this.shadowRoot.getElementById(`highlight-${id}`);
    if (el) el.classList.add('flash', 'pulse');
  }

  stopFlash(id) {
    const el = this.shadowRoot.getElementById(`highlight-${id}`);
    if (el) el.classList.remove('flash', 'pulse');
  }

  removeHighlight(id) {
    const el = this.shadowRoot.getElementById(`highlight-${id}`);
    if (el) {
      el.style.opacity = '0';
      el.style.transform = 'scale(0.8)';
      setTimeout(() => el.remove(), 200);
    }
  }

  activate() {
    if (this.canvas) return;
    this.createCanvas();
    this.addListeners();
  }

  createCanvas() {
    this.canvas = document.createElement('canvas');
    this.canvas.style.position = 'fixed';
    this.canvas.style.top = '0';
    this.canvas.style.left = '0';
    this.canvas.style.width = '100vw';
    this.canvas.style.height = '100vh';
    this.canvas.style.zIndex = '2147483647';
    this.canvas.style.cursor = 'crosshair';
    
    this.canvas.width = window.innerWidth;
    this.canvas.height = window.innerHeight;

    this.ctx = this.canvas.getContext('2d');
    document.body.appendChild(this.canvas);
    this.drawOverlay();
  }

  addListeners() {
    this.onMouseDown = this.handleMouseDown.bind(this);
    this.onMouseMove = this.handleMouseMove.bind(this);
    this.onMouseUp = this.handleMouseUp.bind(this);

    this.canvas.addEventListener('mousedown', this.onMouseDown);
    window.addEventListener('mousemove', this.onMouseMove);
    window.addEventListener('mouseup', this.onMouseUp);
  }

  handleMouseDown(e) {
    this.isDrawing = true;
    this.startX = e.clientX;
    this.startY = e.clientY;
  }

  handleMouseMove(e) {
    if (!this.isDrawing) return;
    this.currentX = e.clientX;
    this.currentY = e.clientY;
    this.draw();
  }

  handleMouseUp(e) {
    if (!this.isDrawing) return;
    this.isDrawing = false;
    
    // Coordinates relative to viewport
    const vx = Math.min(this.startX, e.clientX);
    const vy = Math.min(this.startY, e.clientY);
    const w = Math.abs(this.startX - e.clientX);
    const h = Math.abs(this.startY - e.clientY);

    // Skip tiny snips
    if (w < 5 || h < 5) {
      this.destroy();
      return;
    }

    // Convert to document-relative coordinates
    const docX = vx + window.scrollX;
    const docY = vy + window.scrollY;
    
    const docWidth = Math.max(document.documentElement.scrollWidth, document.body.scrollWidth, window.innerWidth);
    const docHeight = Math.max(document.documentElement.scrollHeight, document.body.scrollHeight, window.innerHeight);

    const snipData = {
      url: window.location.href,
      // Store as percentages of TOTAL DOCUMENT for stability
      top: (docY / docHeight) * 100,
      left: (docX / docWidth) * 100,
      width: (w / docWidth) * 100,
      height: (h / docHeight) * 100,
      timestamp: new Date().toISOString()
    };

    chrome.runtime.sendMessage({ action: "save-highlight", data: snipData });
    this.destroy();
  }

  drawOverlay() {
    this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    this.ctx.fillStyle = 'rgba(0, 0, 0, 0.3)';
    this.ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
  }

  draw() {
    this.drawOverlay();
    const x = Math.min(this.startX, this.currentX);
    const y = Math.min(this.startY, this.currentY);
    const w = Math.abs(this.startX - this.currentX);
    const h = Math.abs(this.startY - this.currentY);
    this.ctx.clearRect(x, y, w, h);
    this.ctx.setLineDash([5, 5]);
    this.ctx.strokeStyle = '#fff';
    this.ctx.lineWidth = 2;
    this.ctx.strokeRect(x, y, w, h);
    this.ctx.fillStyle = 'rgba(255, 255, 255, 0.1)';
    this.ctx.fillRect(x, y, w, h);
  }

  destroy() {
    if (this.canvas) {
      this.canvas.removeEventListener('mousedown', this.onMouseDown);
      window.removeEventListener('mousemove', this.onMouseMove);
      window.removeEventListener('mouseup', this.onMouseUp);
      this.canvas.remove();
      this.canvas = null;
      this.ctx = null;
    }
  }
}

const tool = new SnippingTool();

chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.action === "start-snipping") {
    tool.activate();
  } else if (request.action === "flash-highlight") {
    tool.flashHighlight(request.id);
  } else if (request.action === "stop-flash") {
    tool.stopFlash(request.id);
  } else if (request.action === "remove-highlight") {
    tool.removeHighlight(request.id);
  }
});