// Clicking the toolbar icon opens the panel inside the current Kobo tab, so every API call runs with
// the user's own Kobo sign-in.
chrome.action.onClicked.addListener(async (tab) => {
  try {
    await chrome.scripting.executeScript({ target: { tabId: tab.id }, files: ['csv.js', 'ui.js', 'panel.js'] });
    await chrome.action.setBadgeText({ tabId: tab.id, text: '' });
  } catch {
    // Chrome blocks extensions on its own pages (chrome://, new tab, Web Store, PDF viewer…).
    await chrome.action.setBadgeBackgroundColor({ tabId: tab.id, color: '#b00020' });
    await chrome.action.setBadgeText({ tabId: tab.id, text: '!' });
    await chrome.action.setTitle({ tabId: tab.id, title: "Can't open here. Open a Kobo form, then click the icon again." });
  }
});
