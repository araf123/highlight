document.addEventListener('DOMContentLoaded', async () => {
  const listContainer = document.getElementById('highlightsList');
  const emptyState = document.getElementById('emptyState');

  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab) return;

  const loadHighlights = () => {
    chrome.storage.local.get({ highlights: [] }, (result) => {
      const pageHighlights = result.highlights.filter(h => h.url === tab.url);
      
      if (pageHighlights.length === 0) {
        listContainer.classList.add('hidden');
        emptyState.classList.remove('hidden');
        return;
      }

      listContainer.classList.remove('hidden');
      emptyState.classList.add('hidden');
      listContainer.innerHTML = '';

      pageHighlights.forEach(h => {
        const item = document.createElement('div');
        item.className = 'highlight-item';
        item.dataset.id = h.id;

        item.innerHTML = `
          <div class="thumbnail">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="18" height="18" rx="2" ry="2"/></svg>
          </div>
          <div class="info">
            <div class="title">Highlight</div>
            <div class="coords">At ${Math.round(h.left)}%, ${Math.round(h.top)}%</div>
          </div>
          <button class="icon-btn delete-btn" title="Delete">
            <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-trash-2"><path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/><line x1="10" y1="11" x2="10" y2="17"/><line x1="14" y1="11" x2="14" y2="17"/></svg>
          </button>
        `;

        // Flash feature on hover
        item.addEventListener('mouseenter', () => {
          chrome.tabs.sendMessage(tab.id, { action: "flash-highlight", id: h.id });
        });
        
        item.addEventListener('mouseleave', () => {
          chrome.tabs.sendMessage(tab.id, { action: "stop-flash", id: h.id });
        });

        // Delete feature
        item.querySelector('.delete-btn').addEventListener('click', (e) => {
          e.stopPropagation();
          deleteHighlight(h.id, item);
        });

        listContainer.appendChild(item);
      });
    });
  };

  const deleteHighlight = (id, element) => {
    element.classList.add('fade-out');
    
    setTimeout(() => {
      // 1. Notify background to update storage
      chrome.runtime.sendMessage({ action: "delete-highlight", id: id });
      
      // 2. Notify content script to remove from DOM
      chrome.tabs.sendMessage(tab.id, { action: "remove-highlight", id: id });
      
      // 3. Update UI
      element.remove();
      if (listContainer.children.length === 0) {
        listContainer.classList.add('hidden');
        emptyState.classList.remove('hidden');
      }
    }, 300);
  };

  loadHighlights();
});