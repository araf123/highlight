chrome.commands.onCommand.addListener((command) => {
  if (command === "snipping-mode") {
    chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
      if (tabs[0]?.id) {
        try {
          chrome.tabs.sendMessage(tabs[0].id, { action: "start-snipping" }, (response) => {
            if (chrome.runtime.lastError) {
              console.warn("Could not send message to tab. Content script might not be loaded.", chrome.runtime.lastError.message);
            }
          });
        } catch (err) {
          console.error("Messaging error:", err);
        }
      }
    });
  }
});

chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.action === "save-highlight") {
    const newHighlight = {
      id: self.crypto.randomUUID ? self.crypto.randomUUID() : Date.now().toString(),
      color: "rgba(255, 235, 59, 0.5)", // Default semi-transparent yellow
      ...request.data
    };

    chrome.storage.local.get({ highlights: [] }, (result) => {
      const highlights = result.highlights;
      highlights.push(newHighlight);
      chrome.storage.local.set({ highlights }, () => {
        console.log("Highlight saved:", newHighlight);
      });
    });
  } else if (request.action === "delete-highlight") {
    chrome.storage.local.get({ highlights: [] }, (result) => {
      const filtered = result.highlights.filter(h => h.id !== request.id);
      chrome.storage.local.set({ highlights: filtered });
    });
  }
});