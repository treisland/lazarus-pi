export function mountResearchProviderSettings({ desktop, onChange }) {
  const dialog = document.querySelector('#research-provider-settings');
  const provider = dialog.querySelector('[data-research-provider]');
  const key = dialog.querySelector('[data-research-key]');
  const status = dialog.querySelector('[data-research-status]');
  const save = dialog.querySelector('[data-research-save]');
  const remove = dialog.querySelector('[data-research-remove]');
  const test = desktop.web && document.createElement('button');
  if (test) {
    test.type = 'button';
    test.textContent = 'Test connection';
    save.after(test);
    dialog.querySelector('section').prepend(document.createTextNode('Provider keys are saved in this browser profile. A connection test sends a sample query to the selected provider.'));
  }
  const descriptions = { brave: 'Web and news search', firecrawl: 'Web search and page capture' };
  let connections = {};
  let busy = false;

  function render() {
    for (const option of provider.options) {
      const label = option.dataset.label;
      option.textContent = label + (connections[option.value]?.hasKey ? ' · Configured' : '');
    }
    remove.hidden = !connections[provider.value]?.hasKey;
    if (test) test.disabled = remove.hidden;
    status.textContent = descriptions[provider.value] + (remove.hidden ? ' · API key required' : ' · API key saved');
  }

  function setBusy(value) {
    busy = value;
    for (const field of [provider, key, save, remove]) field.disabled = value;
    if (test) test.disabled = value || !connections[provider.value]?.hasKey;
  }

  async function saveConnection(removeKey) {
    if (busy) return;
    const value = key.value.trim();
    if (!removeKey && !value) {
      status.textContent = 'Enter an API key first.';
      key.focus();
      return;
    }
    setBusy(true);
    try {
      connections = await desktop.saveGumshoeConnection({ provider: provider.value, key: removeKey ? undefined : value, removeKey });
      key.value = '';
      render();
      onChange(connections);
    } catch {
      status.textContent = 'The key could not be updated. Check your device settings and try again.';
    } finally {
      setBusy(false);
    }
  }

  dialog.querySelector('[data-close-research-providers]').onclick = () => dialog.close();
  dialog.addEventListener('close', () => { key.value = ''; });
  provider.onchange = () => { key.value = ''; render(); };
  save.onclick = () => void saveConnection(false);
  remove.onclick = () => void saveConnection(true);
  if (test) test.onclick = async () => {
    if (busy) return;
    setBusy(true);
    status.textContent = 'Testing connection…';
    try {
      await desktop.testGumshoe(provider.value);
      status.textContent = descriptions[provider.value] + ' · Connection verified';
    } catch (error) {
      status.textContent = error.message;
    } finally {
      setBusy(false);
    }
  };

  return async function openResearchSettings() {
    if (dialog.open) return;
    dialog.showModal();
    if (busy) return;
    setBusy(true);
    status.textContent = 'Loading research providers…';
    try {
      connections = await desktop.gumshoeConnections();
      render();
    } catch {
      status.textContent = 'Research providers could not be loaded. Close and reopen these settings to retry.';
      setBusy(false);
      save.disabled = remove.disabled = true;
      return;
    }
    setBusy(false);
    if (dialog.open) provider.focus();
  };
}
