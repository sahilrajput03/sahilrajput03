const isDev = window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1' || window.location.hostname.startsWith('192.168.');
// const isDev = false;

const API_BASE = `https://api${isDev ? "-dev": ""}.mypot.in/api/v1/file-explorer`;
const LAST_CONNECTION_KEY = 'file-explorer-last-connection'
const LAST_VIEW_KEY = 'file-explorer-last-view'
const AUTO_SAVE_KEY = 'file-explorer-auto-save'
const EDITOR_FONT_SIZE_KEY = 'file-explorer-editor-font-size'
const TOC_OPEN_KEY = 'file-explorer-markdown-toc-open'
const TOC_EXPANDED_KEY = 'file-explorer-markdown-toc-expanded'
const MIN_EDITOR_FONT_SIZE = 8
const MAX_EDITOR_FONT_SIZE = 32

function getAutoSavePreference() {
  try {
    return localStorage.getItem(AUTO_SAVE_KEY) === 'true'
  } catch (error) {
    console.error('Unable to read the autosave preference.', error)
    return false
  }
}

function saveAutoSavePreference(enabled) {
  try {
    localStorage.setItem(AUTO_SAVE_KEY, String(enabled))
  } catch (error) {
    console.error('Unable to save the autosave preference.', error)
  }
}

function getEditorFontSize() {
  try {
    const saved = Number(localStorage.getItem(EDITOR_FONT_SIZE_KEY))
    return Number.isInteger(saved) && saved >= MIN_EDITOR_FONT_SIZE && saved <= MAX_EDITOR_FONT_SIZE ? saved : 12
  } catch (error) {
    console.error('Unable to read the editor font size.', error)
    return 12
  }
}

const form = document.querySelector('#connection-form')
const connectionStatus = document.querySelector('#connection-status')
const browserPanel = document.querySelector('#browser-panel')
const fileList = document.querySelector('#file-list')
const breadcrumbs = document.querySelector('#breadcrumbs')
const browserMessage = document.querySelector('#browser-message')
const appMessage = document.querySelector('#app-message')
const emptyState = document.querySelector('#empty-state')
const editorDialog = document.querySelector('#editor-dialog')
const fileConflictDialog = document.querySelector('#file-conflict-dialog')
const fileConflictMessage = document.querySelector('#file-conflict-message')
const takeOverFileButton = document.querySelector('#take-over-file-button')
const editorMessage = document.querySelector('#editor-message')
const editorTitle = document.querySelector('#editor-title')
const editorModeIndicator = document.querySelector('#editor-mode-indicator')
const editorContent = document.querySelector('#file-content')
const plainEditorContainer = document.querySelector('#plain-editor-container')
const markdownEditorContainer = document.querySelector('#markdown-editor-container')
const markdownEditorRoot = document.querySelector('#markdown-editor')
const tocContainer = document.querySelector('#editor-toc')
const tocList = document.querySelector('#editor-toc-list')
const tocViewToggle = document.querySelector('#toc-view-toggle')
const tocScrollbarTrack = document.querySelector('#toc-scrollbar-track')
const tocScrollbarThumb = document.querySelector('#toc-scrollbar-thumb')
const editorFontSizeValue = document.querySelector('#editor-font-size-value')
const decreaseFontSizeButton = document.querySelector('#decrease-font-size-button')
const increaseFontSizeButton = document.querySelector('#increase-font-size-button')
const uploadInput = document.querySelector('#upload-input')

editorDialog.addEventListener('mousedown', event => {
  if (event.target.closest('button, summary')) event.preventDefault()
})

let sessionToken = ''
let homePath = ''
let currentPath = ''
let activeFilePath = ''
let forceTextMode = false
let originalContents = ''
let activeConnection
let deviceName = ''
let activeMarkerPath = ''
let editorReadOnly = false
let editorOpening = false
let markerReleasePromise = Promise.resolve()
let suppressCloseHistoryBack = false
let autoSaveEnabled = getAutoSavePreference()
let editorFontSize = getEditorFontSize()
let markdownEditorMode = false
let markdownEditorInstance
let markdownEditorGeneration = 0
let markdownEditorCleanup
let markdownEditorCreatePromise = Promise.resolve()
let markdownEditorDestroyPromise = Promise.resolve()
let markdownEditorModulePromise
let currentEditorContents = ''
let tocExpanded = false
let autoSaveTimer
let saveStatusTimer
let saveInProgress = false
let saveIndicatorStatus = ''

function updateEditorFontSize() {
  editorContent.style.fontSize = `${editorFontSize}px`
  markdownEditorRoot.style.fontSize = `${editorFontSize}px`
  markdownEditorRoot.querySelector('.ProseMirror')?.style.setProperty('font-size', `${editorFontSize}px`)
  editorFontSizeValue.textContent = `${editorFontSize}px`
  decreaseFontSizeButton.disabled = editorFontSize <= MIN_EDITOR_FONT_SIZE
  increaseFontSizeButton.disabled = editorFontSize >= MAX_EDITOR_FONT_SIZE
}

function getEditorContents() {
  return markdownEditorMode
    ? markdownEditorInstance?.getMarkdown() ?? currentEditorContents
    : editorContent.value
}

function handleEditorContentChanged(contents) {
  currentEditorContents = contents
  if (saveIndicatorStatus === 'success') showSaveIndicator('')
  if (autoSaveEnabled) scheduleAutoSave()
}

function updateTocScrollbar() {
  const fixedHeight = window.innerHeight * 0.28
  const exceedsFixedHeight = tocList.scrollHeight > fixedHeight + 1
  const hasOverflow = tocList.scrollHeight > tocList.clientHeight + 1
  tocViewToggle.hidden = !exceedsFixedHeight
  tocScrollbarTrack.hidden = tocExpanded || !hasOverflow
  if (!hasOverflow || tocExpanded) return

  const trackHeight = tocScrollbarTrack.clientHeight
  if (!trackHeight) return
  const thumbHeight = Math.max(18, trackHeight * tocList.clientHeight / tocList.scrollHeight)
  const maxThumbTop = trackHeight - thumbHeight
  const scrollRatio = tocList.scrollTop / (tocList.scrollHeight - tocList.clientHeight)
  tocScrollbarThumb.style.height = `${thumbHeight}px`
  tocScrollbarThumb.style.transform = `translateY(${maxThumbTop * scrollRatio}px)`
}

function applyTocView() {
  tocList.classList.toggle('is-expanded', tocExpanded)
  tocViewToggle.textContent = tocExpanded ? 'Show less' : 'Show all'
  tocViewToggle.setAttribute('aria-pressed', String(tocExpanded))
  requestAnimationFrame(updateTocScrollbar)
}

function refreshMarkdownToc() {
  const headings = markdownEditorRoot.querySelectorAll('.ProseMirror h1, .ProseMirror h2, .ProseMirror h3, .ProseMirror h4, .ProseMirror h5, .ProseMirror h6')
  const slugCounts = new Map()
  tocList.replaceChildren()
  headings.forEach((heading, index) => {
    const title = heading.textContent.trim() || '(empty heading)'
    const baseSlug = title
      .normalize('NFKD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '') || `heading-${index + 1}`
    const occurrence = (slugCounts.get(baseSlug) || 0) + 1
    slugCounts.set(baseSlug, occurrence)
    const id = occurrence === 1 ? baseSlug : `${baseSlug}-${occurrence}`
    heading.id = id

    const item = document.createElement('li')
    item.style.paddingLeft = `${(Number(heading.tagName.slice(1)) - 1) * 12}px`
    const link = document.createElement('a')
    link.href = `#${id}`
    link.dataset.headingId = id
    link.textContent = title
    item.appendChild(link)
    tocList.appendChild(item)
  })
  requestAnimationFrame(updateTocScrollbar)
}

function readTocPreference(key, fallback = false) {
  try {
    const value = localStorage.getItem(key)
    return value === null ? fallback : value === 'true'
  } catch (error) {
    console.warn('Could not read saved Markdown editor preferences.', error)
    return fallback
  }
}

tocContainer.open = readTocPreference(TOC_OPEN_KEY)
tocExpanded = readTocPreference(TOC_EXPANDED_KEY)
applyTocView()

tocList.addEventListener('scroll', updateTocScrollbar, { passive: true })
window.addEventListener('resize', updateTocScrollbar)
tocContainer.addEventListener('toggle', () => {
  requestAnimationFrame(updateTocScrollbar)
  try {
    localStorage.setItem(TOC_OPEN_KEY, String(tocContainer.open))
  } catch (error) {
    console.warn('Could not save TOC open state.', error)
  }
})
tocViewToggle.addEventListener('click', () => {
  tocExpanded = !tocExpanded
  applyTocView()
  try {
    localStorage.setItem(TOC_EXPANDED_KEY, String(tocExpanded))
  } catch (error) {
    console.warn('Could not save TOC view state.', error)
  }
})
tocList.addEventListener('click', event => {
  const link = event.target.closest('a[data-heading-id]')
  if (!link) return
  event.preventDefault()
  markdownEditorRoot.querySelector(`#${CSS.escape(link.dataset.headingId)}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
})
tocScrollbarTrack.addEventListener('pointerdown', event => {
  const rect = tocScrollbarTrack.getBoundingClientRect()
  const thumbHeight = tocScrollbarThumb.getBoundingClientRect().height
  if (rect.height <= thumbHeight) return
  const targetTop = Math.max(0, Math.min(rect.height - thumbHeight, event.clientY - rect.top - thumbHeight / 2))
  tocList.scrollTop = targetTop / (rect.height - thumbHeight) * (tocList.scrollHeight - tocList.clientHeight)
  tocScrollbarTrack.setPointerCapture(event.pointerId)
  event.preventDefault()
})
tocScrollbarTrack.addEventListener('pointermove', event => {
  if (!tocScrollbarTrack.hasPointerCapture(event.pointerId)) return
  const rect = tocScrollbarTrack.getBoundingClientRect()
  const thumbHeight = tocScrollbarThumb.getBoundingClientRect().height
  if (rect.height <= thumbHeight) return
  const targetTop = Math.max(0, Math.min(rect.height - thumbHeight, event.clientY - rect.top - thumbHeight / 2))
  tocList.scrollTop = targetTop / (rect.height - thumbHeight) * (tocList.scrollHeight - tocList.clientHeight)
})
document.querySelector('#scroll-to-top').addEventListener('click', () => {
  markdownEditorRoot.scrollTo({ top: 0, behavior: 'smooth' })
})
document.querySelector('#scroll-to-bottom').addEventListener('click', () => {
  markdownEditorRoot.scrollTo({ top: markdownEditorRoot.scrollHeight, behavior: 'smooth' })
})

function destroyMarkdownEditor() {
  markdownEditorGeneration++
  markdownEditorCleanup?.()
  markdownEditorCleanup = undefined
  const generation = markdownEditorGeneration
  markdownEditorDestroyPromise = markdownEditorDestroyPromise.catch(() => {}).then(async () => {
    try {
      await markdownEditorCreatePromise
    } catch {}
    const instance = markdownEditorInstance
    markdownEditorInstance = undefined
    if (instance) await instance.destroy()
    if (generation === markdownEditorGeneration) markdownEditorRoot.replaceChildren()
  })
  return markdownEditorDestroyPromise
}

async function createMarkdownEditor(contents, readonly) {
  await destroyMarkdownEditor()
  const generation = markdownEditorGeneration
  try {
    markdownEditorModulePromise ||= import('https://esm.sh/@milkdown/crepe@7.23.0?bundle')
    let milkdownModule
    try {
      milkdownModule = await markdownEditorModulePromise
    } catch (error) {
      markdownEditorModulePromise = undefined
      throw error
    }
    const { Crepe } = milkdownModule
    if (generation !== markdownEditorGeneration) return null

    const crepe = new Crepe({ root: markdownEditorRoot, defaultValue: contents })
    markdownEditorInstance = crepe
    markdownEditorCreatePromise = crepe.create()
    await markdownEditorCreatePromise
    if (generation !== markdownEditorGeneration || !editorDialog.open) {
      if (markdownEditorInstance === crepe) markdownEditorInstance = undefined
      await crepe.destroy()
      return null
    }

    crepe.setReadonly(readonly)
    crepe.on(listener => {
      listener.markdownUpdated((_ctx, markdown) => {
        currentEditorContents = markdown
        handleEditorContentChanged(markdown)
        requestAnimationFrame(refreshMarkdownToc)
      })
    })

    const proseMirror = markdownEditorRoot.querySelector('.ProseMirror')
    if (proseMirror) {
      proseMirror.style.setProperty('padding-top', '0', 'important')
      proseMirror.style.fontSize = `${editorFontSize}px`
      proseMirror.style.color = '#000'
    }
    refreshMarkdownToc()

    if (matchMedia('(max-width: 768px), (pointer: coarse)').matches) {
      let repositionTimer
      const repositionToolbar = () => {
        clearTimeout(repositionTimer)
        repositionTimer = setTimeout(() => requestAnimationFrame(() => {
          const toolbar = markdownEditorRoot.querySelector('.milkdown-toolbar[data-show="true"]')
          const selection = window.getSelection()
          if (!toolbar || !selection || selection.isCollapsed || !selection.rangeCount) return

          const selectedRect = selection.getRangeAt(0).getBoundingClientRect()
          const toolbarRect = toolbar.getBoundingClientRect()
          const offsetParent = toolbar.offsetParent || markdownEditorRoot
          const parentRect = offsetParent.getBoundingClientRect()
          const isAboveSelection = toolbarRect.bottom <= selectedRect.top
          const top = isAboveSelection
            ? selectedRect.top - parentRect.top + offsetParent.scrollTop - toolbarRect.height - 65
            : selectedRect.bottom - parentRect.top + offsetParent.scrollTop + 100
          toolbar.style.setProperty('top', `${top}px`, 'important')
        }), 120)
      }

      document.addEventListener('selectionchange', repositionToolbar)
      markdownEditorRoot.addEventListener('touchend', repositionToolbar)
      const placementObserver = new MutationObserver(repositionToolbar)
      placementObserver.observe(markdownEditorRoot, { attributes: true, subtree: true, attributeFilter: ['data-show'] })
      markdownEditorCleanup = () => {
        clearTimeout(repositionTimer)
        document.removeEventListener('selectionchange', repositionToolbar)
        markdownEditorRoot.removeEventListener('touchend', repositionToolbar)
        placementObserver.disconnect()
      }
    }

    currentEditorContents = crepe.getMarkdown()
    return currentEditorContents
  } catch (error) {
    if (generation === markdownEditorGeneration) await destroyMarkdownEditor()
    throw error
  }
}

function changeEditorFontSize(amount) {
  const nextSize = Math.min(MAX_EDITOR_FONT_SIZE, Math.max(MIN_EDITOR_FONT_SIZE, editorFontSize + amount))
  if (nextSize === editorFontSize) return
  editorFontSize = nextSize
  updateEditorFontSize()
  try {
    localStorage.setItem(EDITOR_FONT_SIZE_KEY, String(editorFontSize))
  } catch (error) {
    console.error('Unable to save the editor font size.', error)
  }
}

updateEditorFontSize()

function setExplorerHistory(path, file = null, mode = 'push') {
  const state = { fileExplorer: true, path, file }
  if (mode === 'replace') history.replaceState(state, '')
  else if (mode === 'push') history.pushState(state, '')
}

async function navigateDirectory(path) {
  if (path === currentPath) return
  if (await loadDirectory(path)) setExplorerHistory(path)
}

function handleEditorSaveShortcut(event) {
  if (!event.metaKey || event.ctrlKey || event.key.toLowerCase() !== 's' || !editorDialog.open) return
  event.preventDefault()
  const saveButton = document.querySelector('#save-file-button')
  if (!saveButton.disabled) saveButton.click()
}

function updateAutoSaveUi() {
  const toggle = document.querySelector('#toggle-autosave-button')
  const saveButton = document.querySelector('#save-file-button')
  toggle.textContent = autoSaveEnabled ? 'Disable autosave' : 'Enable autosave'
  toggle.setAttribute('aria-pressed', String(autoSaveEnabled))
  toggle.classList.toggle('hidden', editorReadOnly)
  saveButton.classList.toggle('hidden', autoSaveEnabled || editorReadOnly)
}

function showSaveIndicator(status) {
  const indicator = document.querySelector('#save-indicator')
  clearTimeout(saveStatusTimer)
  saveIndicatorStatus = status
  indicator.classList.toggle('hidden', !status)
  indicator.classList.toggle('is-success', status === 'success')
  indicator.classList.toggle('is-error', status === 'error')
  indicator.setAttribute('aria-label', status === 'success' ? 'File saved' : status === 'error' ? 'File save failed' : 'File save status')
  indicator.title = status === 'success' ? 'Saved' : status === 'error' ? 'Save failed' : ''
  if (status === 'success') saveStatusTimer = setTimeout(() => showSaveIndicator(''), 2000)
}

function scheduleAutoSave() {
  clearTimeout(autoSaveTimer)
  if (!autoSaveEnabled || getEditorContents() === originalContents) return
  autoSaveTimer = setTimeout(() => { void saveEditorFile(true) }, 1000)
}

document.addEventListener('click', event => {
  if (event.target.closest('.action-menu')) return
  document.querySelectorAll('.action-menu[open]').forEach(menu => menu.removeAttribute('open'))
})

const moreActionsIcon = '<svg class="more-actions-icon" aria-hidden="true" viewBox="0 0 24 24" fill="currentColor"><circle cx="12" cy="5" r="1.8"/><circle cx="12" cy="12" r="1.8"/><circle cx="12" cy="19" r="1.8"/></svg>'

function showMessage(element, message, success = false) {
  element.textContent = element === browserMessage && !message ? '\u00a0' : message
  if (element !== browserMessage) element.classList.toggle('hidden', !message)
  element.classList.toggle('success', success)
  element.classList.toggle('loading', element === editorMessage && message === 'Loading file…')
}

function apiUrl(endpoint, query = {}) {
  const url = new URL(`${API_BASE}${endpoint}`)
  for (const [key, value] of Object.entries(query)) url.searchParams.set(key, value)
  return url
}

async function request(endpoint, options = {}, query = {}) {
  const headers = new Headers(options.headers || {})
  if (sessionToken) headers.set('x-sftp-session', sessionToken)
  const response = await fetch(apiUrl(endpoint, query), {
    ...options,
    headers,
    cache: 'no-store'
  })
  if (!response.ok) {
    let message = `Request failed (${response.status}).`
    try {
      const result = await response.json()
      if (result.message) message = result.message
    } catch {}
    const error = new Error(message)
    error.status = response.status
    throw error
  }
  return response
}

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, character => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  })[character])
}

function joinPath(parent, child) {
  return `${parent.replace(/\/+$/, '')}/${child}`
}

function formatSize(bytes) {
  if (bytes < 1024) return `${bytes} B`
  const units = ['KB', 'MB', 'GB', 'TB']
  let size = bytes / 1024
  let unit = units[0]
  for (let i = 1; size >= 1024 && i < units.length; i++) {
    size /= 1024
    unit = units[i]
  }
  return `${size.toFixed(size < 10 ? 1 : 0)} ${unit}`
}

function formatDate(timestamp) {
  if (!timestamp) return '—'
  const date = new Date(timestamp)
  return Number.isNaN(date.valueOf()) ? '—' : date.toLocaleString()
}

function renderBreadcrumbs() {
  const pathParts = currentPath.split('/').filter(Boolean)
  const points = [{ title: homePath.split('/').filter(Boolean).at(-1) || '/', path: homePath }]
  let path = homePath
  const rootParts = homePath.split('/').filter(Boolean).length
  pathParts.slice(rootParts).forEach(part => {
    path = joinPath(path, part)
    points.push({ title: part, path })
  })
  breadcrumbs.innerHTML = points.map((point, index) => `
    ${index ? '<span aria-hidden="true">/</span>' : ''}
    <button class="breadcrumb${index === points.length - 1 ? ' current' : ''}" type="button" data-path="${escapeHtml(point.path)}">${escapeHtml(point.title)}</button>
  `).join('')
}

function renderEntries(entries) {
  const sorted = [...entries].sort((left, right) =>
    Number(right.isDirectory) - Number(left.isDirectory) || left.name.localeCompare(right.name, undefined, { sensitivity: 'base' })
  )
  fileList.innerHTML = sorted.map(entry => {
    const path = escapeHtml(entry.path)
    const name = escapeHtml(entry.name)
    const modified = escapeHtml(formatDate(entry.modifyTime))
    const size = entry.isDirectory ? '—' : escapeHtml(formatSize(entry.size || 0))
    const icon = entry.isDirectory ? '▰' : '▤'
    const openAction = entry.isDirectory ? 'open' : 'edit-text'
    return `<tr data-row-action="${openAction}" data-path="${path}" data-name="${name}">
      <td><button class="file-name-button" type="button" data-action="${entry.isDirectory ? 'open' : 'edit-text'}" data-path="${path}" data-name="${name}" data-directory="${entry.isDirectory}">
        <span class="file-icon${entry.isDirectory ? ' directory' : ''}" aria-hidden="true">${icon}</span>
        <span class="file-label">${name}</span>
      </button></td>
      <td><button class="file-meta-button" type="button" aria-label="Open ${name}, modified ${modified}" data-action="${openAction}" data-path="${path}" data-name="${name}" data-directory="${entry.isDirectory}">${modified}<span class="mobile-file-size">${size}</span></button></td>
      <td><button class="file-meta-button file-size-button" type="button" aria-label="Open ${name}, size ${size}" data-action="${openAction}" data-path="${path}" data-name="${name}" data-directory="${entry.isDirectory}">${size}</button></td>
      <td><div class="row-actions">
        <details class="action-menu row-action-menu">
          <summary class="action-menu-trigger" aria-label="More actions for ${name}" title="More actions">${moreActionsIcon}</summary>
          <div class="action-menu-items">
            <button class="action-menu-item" type="button" data-action="rename" data-path="${path}" data-name="${name}">Rename</button>
            ${entry.isDirectory ? '' : `<button class="action-menu-item" type="button" data-action="download" data-path="${path}" data-name="${name}">Download</button>`}
            <button class="action-menu-item danger" type="button" data-action="delete" data-path="${path}" data-name="${name}" data-directory="${entry.isDirectory}">Delete</button>
          </div>
        </details>
      </div></td>
    </tr>`
  }).join('')
  emptyState.classList.toggle('hidden', sorted.length !== 0)
}

async function loadDirectory(path = currentPath) {
  showMessage(browserMessage, 'Loading…')
  const refreshButton = document.querySelector('#refresh-button')
  refreshButton.disabled = true
  try {
    const response = await request('/list', {}, { path })
    const entries = await response.json()
    currentPath = path
    renderBreadcrumbs()
    renderEntries(entries)
    saveLastView(path)
    const folderCount = entries.filter(entry => entry.isDirectory).length
    const fileCount = entries.length - folderCount
    showMessage(
      browserMessage,
      `${folderCount} ${folderCount === 1 ? 'folder' : 'folders'}, ${fileCount} ${fileCount === 1 ? 'file' : 'files'}`,
      true
    )
    return true
  } catch (error) {
    showMessage(browserMessage, error.message)
    return false
  } finally {
    refreshButton.disabled = false
  }
}

function setConnected(connected) {
  browserPanel.classList.toggle('hidden', !connected)
  document.querySelector('.connection-card').classList.toggle('hidden', connected)
  form.classList.toggle('hidden', connected)
  connectionStatus.classList.toggle('connected', false)
  connectionStatus.textContent = 'Not connected'
  const connectedControls = document.querySelector('#connected-controls')
  connectedControls.classList.toggle('hidden', !connected)
  const account = document.querySelector('#connected-account')
  account.textContent = connected ? `${form.elements.username.value}@${form.elements.host.value}` : ''
  document.querySelector('#connect-button').textContent = 'Connect'
  document.querySelector('#connect-button').disabled = connected
}

function saveLastConnection(connection) {
  try {
    localStorage.setItem(LAST_CONNECTION_KEY, JSON.stringify(connection))
  } catch (error) {
    console.error('Unable to save the SFTP connection for this tab session.', error)
    showMessage(appMessage, 'Connected, but this browser could not save the connection for automatic reconnect.')
  }
}

function clearLastConnection() {
  try {
    localStorage.removeItem(LAST_CONNECTION_KEY)
    localStorage.removeItem(LAST_VIEW_KEY)
  } catch (error) {
    console.error('Unable to clear the saved SFTP connection.', error)
    showMessage(appMessage, 'Unable to clear the saved connection from this browser tab.')
  }
}

function getLastView(connection) {
  try {
    const saved = JSON.parse(localStorage.getItem(LAST_VIEW_KEY) || 'null')
    if (
      saved?.host === connection.host &&
      saved?.username === connection.username &&
      saved?.port === connection.port &&
      typeof saved.path === 'string'
    ) return saved
  } catch (error) {
    console.error('Unable to read the saved file-explorer location.', error)
    showMessage(appMessage, 'Could not restore the last opened location.')
  }
  return undefined
}

function saveLastView(path, file = null) {
  if (!activeConnection) return
  try {
    localStorage.setItem(LAST_VIEW_KEY, JSON.stringify({
      host: activeConnection.host,
      username: activeConnection.username,
      port: activeConnection.port,
      path,
      file
    }))
  } catch (error) {
    console.error('Unable to save the last file-explorer location.', error)
    showMessage(appMessage, 'The last opened location could not be saved.')
  }
}

function isWithinHome(path) {
  return typeof path === 'string' &&
    (path === homePath || path.startsWith(homePath === '/' ? '/' : `${homePath}/`))
}

function markerPathFor(filePath) {
  return `${filePath}.isOpen`
}

function showFileConflict(filePath, otherDeviceName) {
  const filename = filePath.split('/').at(-1)
  fileConflictMessage.textContent = `File is already open on ${otherDeviceName}.`
  takeOverFileButton.textContent = `Delete ${filename}.isOpen and open file`
  return new Promise(resolve => {
    const handleClose = () => {
      fileConflictDialog.removeEventListener('close', handleClose)
      resolve(fileConflictDialog.returnValue || 'cancel')
    }
    fileConflictDialog.addEventListener('close', handleClose)
    fileConflictDialog.showModal()
  })
}

async function readFileMarker(path) {
  const response = await request('/file', {}, { path })
  return (await response.text()).trim()
}

async function deleteRemoteFile(path) {
  await request('/entry', { method: 'DELETE' }, { path })
}

async function releaseFileMarker(path, keepalive = false) {
  const response = await request('/file', { keepalive }, { path })
  const markerOwner = (await response.text()).trim()
  if (markerOwner === deviceName) await request('/entry', { method: 'DELETE', keepalive }, { path })
}

async function createFileMarker(path) {
  await request('/text-file', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ path, content: deviceName, create: true })
  })
}

async function acquireFileMarker(filePath) {
  await markerReleasePromise
  const markerPath = markerPathFor(filePath)
  const markerName = markerPath.split('/').at(-1)
  const parentPath = filePath.slice(0, filePath.lastIndexOf('/')) || '/'

  for (let attempt = 0; attempt < 3; attempt++) {
    const response = await request('/list', {}, { path: parentPath })
    const entries = await response.json()
    const markerExists = entries.some(entry => entry.name === markerName)
    if (markerExists) {
      const existingDeviceName = await readFileMarker(markerPath)
      if (existingDeviceName !== deviceName) {
        const choice = await showFileConflict(filePath, existingDeviceName || 'an unknown device')
        if (choice === 'readonly') return 'readonly'
        if (choice !== 'takeover') return 'cancel'
      }
      await deleteRemoteFile(markerPath)
    }

    try {
      await createFileMarker(markerPath)
      return 'edit'
    } catch (error) {
      if (error.status !== 409 || attempt === 2) throw error
    }
  }
  throw new Error('Could not open this file. Please try again.')
}

function restoreConnectionFields(connection) {
  form.elements.host.value = connection.host
  form.elements.port.value = String(connection.port)
  form.elements.username.value = connection.username
  form.elements.deviceName.value = connection.deviceName || ''
  form.elements.authMethod.value = connection.authMethod
  form.elements.password.value = connection.password || ''
  form.elements.privateKey.value = connection.privateKey || ''
  form.elements.passphrase.value = connection.passphrase || ''
  form.elements['authMethod'].dispatchEvent(new Event('change'))
}

async function connectSftp(connection) {
  const button = document.querySelector('#connect-button')
  button.disabled = true
  button.textContent = 'Connecting…'
  showMessage(appMessage, '')
  connection.deviceName = connection.deviceName.trim()
  deviceName = connection.deviceName

  const body = {
    host: connection.host,
    port: Number(connection.port),
    username: connection.username,
    ...(connection.authMethod === 'password'
      ? { password: connection.password }
      : { privateKey: connection.privateKey, passphrase: connection.passphrase })
  }

  try {
    const response = await fetch(apiUrl('/connect'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      cache: 'no-store'
    })
    const result = await response.json()
    if (!response.ok) throw new Error(result.message || `Connection failed (${response.status}).`)
    sessionToken = result.sessionToken
    homePath = result.root
    currentPath = homePath
    activeConnection = connection
    const lastView = getLastView(connection)
    saveLastConnection(connection)
    form.elements.password.value = ''
    form.elements.privateKey.value = ''
    form.elements.passphrase.value = ''
    setConnected(true)
    const requestedPath = lastView && isWithinHome(lastView.path) ? lastView.path : homePath
    setExplorerHistory(requestedPath, null, 'replace')
    let loaded = await loadDirectory(requestedPath)
    if (!loaded && requestedPath !== homePath) loaded = await loadDirectory(homePath)
    if (
      loaded && lastView?.file &&
      typeof lastView.file.path === 'string' &&
      typeof lastView.file.name === 'string' &&
      isWithinHome(lastView.file.path) &&
      lastView.file.path.slice(0, lastView.file.path.lastIndexOf('/')) === currentPath
    ) {
      await openEditor(lastView.file.path, lastView.file.name, true)
    }
  } catch (error) {
    setConnected(false)
    showMessage(appMessage, error.message)
  }
}

document.querySelector('#auth-method').addEventListener('change', event => {
  const useKey = event.target.value === 'privateKey'
  document.querySelector('#password-field').classList.toggle('hidden', useKey)
  document.querySelector('#private-key-field').classList.toggle('hidden', !useKey)
  document.querySelector('#passphrase-field').classList.toggle('hidden', !useKey)
})

document.querySelector('#fill-sample-button').addEventListener('click', () => {
  form.elements.host.value = 'mypot.in'
  form.elements.username.value = 'user1'
})

form.addEventListener('submit', async event => {
  event.preventDefault()
  const values = new FormData(form)
  const connection = {
    host: String(values.get('host')).trim(),
    port: Number(values.get('port')),
    username: String(values.get('username')).trim(),
    deviceName: String(values.get('deviceName')).trim(),
    authMethod: String(values.get('authMethod')),
    password: String(values.get('password') || ''),
    privateKey: String(values.get('privateKey') || ''),
    passphrase: String(values.get('passphrase') || '')
  }
  if (!connection.deviceName) {
    showMessage(appMessage, 'Enter a device name to continue.')
    form.elements.deviceName.focus()
    return
  }
  await connectSftp(connection)
})

function restoreLastConnection() {
  let saved
  try {
    const serialized = localStorage.getItem(LAST_CONNECTION_KEY)
    if (!serialized) return
    saved = JSON.parse(serialized)
  } catch (error) {
    console.error('Unable to read the saved SFTP connection from this browser tab.', error)
    clearLastConnection()
    showMessage(appMessage, 'Could not read the saved connection. Please enter your SFTP details again.')
    return
  }
  if (
    !saved || typeof saved.host !== 'string' || typeof saved.username !== 'string' ||
    !Number.isInteger(saved.port) || !['password', 'privateKey'].includes(saved.authMethod)
  ) {
    clearLastConnection()
    showMessage(appMessage, 'The saved connection details are invalid. Please enter them again.')
    return
  }
  restoreConnectionFields(saved)
  if (typeof saved.deviceName !== 'string' || !saved.deviceName.trim()) {
    showMessage(appMessage, 'Please enter a device name to reconnect.')
    form.elements.deviceName.focus()
    return
  }
  document.querySelector('.connection-card').classList.add('hidden')
  void connectSftp(saved)
}

restoreLastConnection()

document.querySelector('#refresh-button').addEventListener('click', () => loadDirectory(currentPath))

window.addEventListener('popstate', event => {
  const state = event.state
  if (!state?.fileExplorer || !isWithinHome(state.path)) return

  if (editorDialog.open && !state.file) {
    suppressCloseHistoryBack = true
    editorDialog.close()
  }
  if (state.path !== currentPath) void loadDirectory(state.path)
})

breadcrumbs.addEventListener('click', event => {
  const button = event.target.closest('[data-path]')
  if (button) void navigateDirectory(button.dataset.path)
})

fileList.addEventListener('click', async event => {
  const menuTrigger = event.target.closest('.row-action-menu > summary')
  if (menuTrigger) {
    fileList.querySelectorAll('.row-action-menu[open]').forEach(menu => {
      if (menu !== menuTrigger.parentElement) menu.removeAttribute('open')
    })
    return
  }

  const button = event.target.closest('[data-action]')
  if (!button) {
    if (event.target.closest('.row-actions, .action-menu')) return
    const row = event.target.closest('tr[data-row-action]')
    if (!row) return
    if (row.dataset.rowAction === 'open') return navigateDirectory(row.dataset.path)
    return openEditor(row.dataset.path, row.dataset.name, true)
  }
  button.closest('.action-menu')?.removeAttribute('open')
  const { action, path, name } = button.dataset
  if (button.dataset.directory === 'true' && ['open', 'edit', 'edit-text'].includes(action)) {
    return navigateDirectory(path)
  }
  if (action === 'open') return navigateDirectory(path)
  if (action === 'edit') return openEditor(path, name)
  if (action === 'edit-text') return openEditor(path, name, true)
  if (action === 'download') return downloadFile(path, name, button)
  if (action === 'rename') return renameEntry(path, name)
  if (action === 'delete') return deleteEntry(path, name, button.dataset.directory === 'true')
})

document.querySelector('#new-folder-button').addEventListener('click', async () => {
  const name = window.prompt('New folder name')
  if (!name?.trim()) return
  try {
    await request('/directory', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ path: joinPath(currentPath, name.trim()) })
    })
    await loadDirectory(currentPath)
  } catch (error) {
    showMessage(browserMessage, error.message)
  }
})

document.querySelector('#new-file-button').addEventListener('click', async () => {
  const name = window.prompt('New file name')
  if (!name?.trim()) return
  const filename = name.trim()
  if (filename.includes('/') || filename === '.' || filename === '..') {
    showMessage(browserMessage, 'Enter a file name without folder separators.')
    return
  }
  const path = joinPath(currentPath, filename)
  try {
    await request('/text-file', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ path, content: '', create: true })
    })
    await loadDirectory(currentPath)
    await openEditor(path, filename, true)
  } catch (error) {
    showMessage(browserMessage, error.message)
  }
})

document.querySelector('#upload-button').addEventListener('click', () => uploadInput.click())
uploadInput.addEventListener('change', async () => {
  const files = [...uploadInput.files]
  if (!files.length) return
  showMessage(browserMessage, `Uploading ${files.length} ${files.length === 1 ? 'file' : 'files'}…`)
  try {
    for (const file of files) {
      const response = await request('/file', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/octet-stream' },
        body: file
      }, { path: joinPath(currentPath, file.name) })
      await response.json()
    }
    showMessage(browserMessage, `${files.length} ${files.length === 1 ? 'file' : 'files'} uploaded.`, true)
    await loadDirectory(currentPath)
  } catch (error) {
    showMessage(browserMessage, error.message)
  } finally {
    uploadInput.value = ''
  }
})

async function renameEntry(path, oldName) {
  const newName = window.prompt('Rename to', oldName)
  if (!newName?.trim() || newName.trim() === oldName) return
  try {
    await request('/rename', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ path, newPath: joinPath(currentPath, newName.trim()) })
    })
    await loadDirectory(currentPath)
  } catch (error) {
    showMessage(browserMessage, error.message)
  }
}

async function deleteEntry(path, name, isDirectory) {
  const warning = isDirectory
    ? `Delete "${name}" and everything inside it? This cannot be undone.`
    : `Delete "${name}"? This cannot be undone.`
  if (!window.confirm(warning)) return
  try {
    await request('/entry', { method: 'DELETE' }, { path })
    await loadDirectory(currentPath)
  } catch (error) {
    showMessage(browserMessage, error.message)
  }
}

function isTextType(contentType, name) {
  const mimeType = (contentType || '').split(';')[0].trim().toLowerCase()
  if (mimeType.startsWith('text/') || ['application/json', 'application/xml', 'application/javascript', 'image/svg+xml'].includes(mimeType)) return true
  return /\.(txt|md|csv|log|json|ya?ml|xml|html?|css|[cm]?js|tsx?|jsx?|py|sh|toml|ini|conf|env|sql|svg)$/i.test(name)
}

async function openEditor(path, name, forceText = false) {
  if (editorDialog.open || editorOpening) return
  editorOpening = true
  let mode
  try {
    mode = await acquireFileMarker(path)
    if (mode === 'cancel') return
    await destroyMarkdownEditor()
  } catch (error) {
    await releaseFileMarker(markerPathFor(path)).catch(() => {})
    showMessage(browserMessage, error.message)
    return
  } finally {
    editorOpening = false
  }

  clearTimeout(autoSaveTimer)
  showSaveIndicator('')
  activeFilePath = path
  markdownEditorMode = /\.md$/i.test(name)
  plainEditorContainer.classList.toggle('hidden', markdownEditorMode)
  markdownEditorContainer.classList.toggle('hidden', !markdownEditorMode)
  editorReadOnly = mode === 'readonly'
  activeMarkerPath = editorReadOnly ? '' : markerPathFor(path)
  forceTextMode = forceText
  originalContents = ''
  editorTitle.textContent = name
  editorTitle.disabled = editorReadOnly
  editorModeIndicator.classList.toggle('hidden', !editorReadOnly)
  editorContent.value = ''
  currentEditorContents = ''
  editorContent.disabled = false
  editorContent.readOnly = editorReadOnly
  document.querySelector('#save-file-button').disabled = true
  document.querySelector('#save-file-button').textContent = 'Save'
  updateAutoSaveUi()
  document.querySelector('#reload-file-button').classList.remove('hidden')
  document.querySelector('#download-file-button').classList.remove('hidden')
  document.querySelector('#rename-file-button').classList.toggle('hidden', editorReadOnly)
  document.querySelector('#delete-file-button').classList.toggle('hidden', editorReadOnly)
  showMessage(editorMessage, '')
  editorDialog.showModal()
  document.addEventListener('keydown', handleEditorSaveShortcut)
  setExplorerHistory(currentPath, { path, name })
  saveLastView(currentPath, { path, name })
  try {
    const loaded = await reloadEditorFile()
    if (!loaded) return
  } catch (error) {
    showMessage(editorMessage, error.message)
  }
}

editorDialog.addEventListener('close', () => {
  const markerPath = activeMarkerPath
  activeMarkerPath = ''
  if (markerPath && !editorReadOnly) {
    markerReleasePromise = releaseFileMarker(markerPath)
      .then(() => sessionToken && currentPath ? loadDirectory(currentPath) : undefined)
      .catch(error => showMessage(browserMessage, error.message))
  }
  clearTimeout(autoSaveTimer)
  void destroyMarkdownEditor().catch(error => console.error('Unable to destroy the Markdown editor.', error))
  clearTimeout(saveStatusTimer)
  showSaveIndicator('')
  document.removeEventListener('keydown', handleEditorSaveShortcut)
  editorDialog.querySelector('.editor-action-menu')?.removeAttribute('open')
  editorReadOnly = false
  editorContent.readOnly = false
  plainEditorContainer.classList.remove('hidden')
  markdownEditorContainer.classList.add('hidden')
  markdownEditorMode = false
  editorTitle.disabled = false
  editorModeIndicator.classList.add('hidden')
  saveLastView(currentPath)
  if (suppressCloseHistoryBack) {
    suppressCloseHistoryBack = false
    return
  }
  if (history.state?.fileExplorer && history.state.file) history.back()
})

async function reloadEditorFile() {
  const saveButton = document.querySelector('#save-file-button')
  const reloadButton = document.querySelector('#reload-file-button')
  saveButton.disabled = true
  reloadButton.disabled = true
  reloadButton.classList.add('is-loading')
  reloadButton.setAttribute('aria-label', 'Loading file')
  reloadButton.title = 'Loading file…'
  showMessage(editorMessage, '')
  try {
    const response = await request('/file', {}, { path: activeFilePath })
    const contentType = response.headers.get('content-type')
    if (!forceTextMode && !isTextType(contentType, activeFilePath)) {
      editorDialog.close()
      await downloadFile(
        activeFilePath,
        activeFilePath.split('/').at(-1),
        document.querySelector('#download-file-button')
      )
      return false
    }
    const contents = await response.text()
    if (markdownEditorMode) {
      try {
        const markdown = await createMarkdownEditor(contents, editorReadOnly)
        if (markdown === null) return false
        currentEditorContents = markdown
      } catch (error) {
        console.error('Could not initialize Crepe for this Markdown file.', error)
        markdownEditorMode = false
        markdownEditorContainer.classList.add('hidden')
        plainEditorContainer.classList.remove('hidden')
        editorContent.value = contents
        editorContent.readOnly = editorReadOnly
        currentEditorContents = contents
        showMessage(editorMessage, 'Crepe could not load. This Markdown file is open in plain-text mode.')
      }
    } else {
      editorContent.value = contents
      currentEditorContents = contents
    }
    originalContents = getEditorContents()
    saveButton.disabled = editorReadOnly
    if (markdownEditorMode) showMessage(editorMessage, '')
    return true
  } finally {
    reloadButton.disabled = false
    reloadButton.classList.remove('is-loading')
    reloadButton.setAttribute('aria-label', 'Reload file from server')
    reloadButton.title = 'Reload file'
  }
}

document.querySelector('#reload-file-button').addEventListener('click', async () => {
  if (getEditorContents() !== originalContents && !window.confirm('Discard your unsaved edits and reload the latest server version?')) return
  clearTimeout(autoSaveTimer)
  try {
    await reloadEditorFile()
  } catch (error) {
    showMessage(editorMessage, error.message)
  }
})

async function renameOpenFile(button) {
  button.closest('.action-menu')?.removeAttribute('open')
  const currentName = activeFilePath.split('/').at(-1)
  const newName = window.prompt('Rename to', currentName)
  if (!newName?.trim() || newName.trim() === currentName) return
  const filename = newName.trim()
  if (filename.includes('/') || filename === '.' || filename === '..') {
    showMessage(editorMessage, 'Enter a file name without folder separators.')
    return
  }

  button.disabled = true
  let markerMoved = false
  let previousMarkerPath = ''
  let nextMarkerPath = ''
  try {
    const parentPath = activeFilePath.slice(0, activeFilePath.lastIndexOf('/')) || '/'
    const newPath = joinPath(parentPath, filename)
    previousMarkerPath = activeMarkerPath
    nextMarkerPath = previousMarkerPath ? markerPathFor(newPath) : ''
    if (previousMarkerPath) {
      await request('/rename', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ path: previousMarkerPath, newPath: nextMarkerPath })
      })
      markerMoved = true
    }
    await request('/rename', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ path: activeFilePath, newPath })
    })
    if (markerMoved) activeMarkerPath = nextMarkerPath
    activeFilePath = newPath
    editorTitle.textContent = filename
    await loadDirectory(currentPath)
    saveLastView(currentPath, { path: activeFilePath, name: filename })
    showMessage(editorMessage, '')
  } catch (error) {
    if (markerMoved) {
      try {
        await request('/rename', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ path: nextMarkerPath, newPath: previousMarkerPath })
        })
      } catch (restoreError) {
        activeMarkerPath = nextMarkerPath
        showMessage(editorMessage, `Rename failed and the open marker could not be restored: ${restoreError.message}`)
        button.disabled = false
        return
      }
    }
    showMessage(editorMessage, error.message)
  } finally {
    button.disabled = false
  }
}

document.querySelector('#rename-file-button').addEventListener('click', event => {
  renameOpenFile(event.currentTarget)
})

editorTitle.addEventListener('click', event => {
  renameOpenFile(event.currentTarget)
})

document.querySelector('#delete-file-button').addEventListener('click', async event => {
  event.currentTarget.closest('.action-menu')?.removeAttribute('open')
  const filename = activeFilePath.split('/').at(-1)
  const hasUnsavedChanges = getEditorContents() !== originalContents
  const warning = hasUnsavedChanges
    ? `Delete "${filename}"? This cannot be undone. Your unsaved changes will be lost.`
    : `Delete "${filename}"? This cannot be undone.`
  if (!window.confirm(warning)) return

  const button = event.currentTarget
  button.disabled = true
  try {
    await request('/entry', { method: 'DELETE' }, { path: activeFilePath })
    editorDialog.close()
    await loadDirectory(currentPath)
  } catch (error) {
    showMessage(editorMessage, error.message)
  } finally {
    button.disabled = false
  }
})

async function saveEditorFile(isAutoSave) {
  if (editorReadOnly || saveInProgress || getEditorContents() === originalContents) return false

  const button = document.querySelector('#save-file-button')
  const contents = getEditorContents()
  saveInProgress = true
  button.disabled = true
  button.classList.remove('saved')
  try {
    await request('/text-file', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ path: activeFilePath, content: contents })
    })
    originalContents = contents
    currentEditorContents = contents
    showSaveIndicator('success')
    showMessage(editorMessage, '')
    if (!isAutoSave) {
      button.classList.add('saved')
      setTimeout(() => button.classList.remove('saved'), 1000)
    }
    await loadDirectory(currentPath)
    return true
  } catch (error) {
    showSaveIndicator('error')
    showMessage(editorMessage, error.message)
    return false
  } finally {
    saveInProgress = false
    button.disabled = false
    if (autoSaveEnabled && editorDialog.open && getEditorContents() !== originalContents) scheduleAutoSave()
  }
}

document.querySelector('#save-file-button').addEventListener('click', async () => {
  await saveEditorFile(false)
})

document.querySelector('#toggle-autosave-button').addEventListener('click', () => {
  autoSaveEnabled = !autoSaveEnabled
  saveAutoSavePreference(autoSaveEnabled)
  updateAutoSaveUi()
  document.querySelector('.editor-action-menu')?.removeAttribute('open')
  if (autoSaveEnabled) scheduleAutoSave()
  else clearTimeout(autoSaveTimer)
})

decreaseFontSizeButton.addEventListener('click', () => changeEditorFontSize(-1))
increaseFontSizeButton.addEventListener('click', () => changeEditorFontSize(1))

editorContent.addEventListener('input', () => {
  handleEditorContentChanged(editorContent.value)
})

document.querySelector('#download-file-button').addEventListener('click', event => {
  event.currentTarget.closest('.action-menu')?.removeAttribute('open')
  downloadFile(activeFilePath, activeFilePath.split('/').at(-1), event.currentTarget)
})

async function downloadFile(path, name, button) {
  button?.classList.remove('download-complete')
  if (button) button.title = 'Download'
  try {
    const response = await request('/file', {}, { path })
    const blob = await response.blob()
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = name
    document.body.append(link)
    link.click()
    link.remove()
    setTimeout(() => URL.revokeObjectURL(url), 60000)
    button?.classList.add('download-complete')
    if (button) button.title = 'Downloaded'
  } catch (error) {
    showMessage(browserMessage, error.message)
  }
}

editorDialog.querySelector('.dialog-close-form').addEventListener('submit', event => {
  if (getEditorContents() !== originalContents && !window.confirm('Discard your unsaved edits?')) event.preventDefault()
})

document.querySelector('#connection-disconnect-button').addEventListener('click', async () => {
  try {
    await request('/disconnect', { method: 'POST' })
  } catch (error) {
    showMessage(appMessage, error.message)
  } finally {
    sessionToken = ''
    homePath = ''
    currentPath = ''
    activeConnection = undefined
    clearLastConnection()
    fileList.replaceChildren()
    setConnected(false)
  }
})

window.addEventListener('pagehide', () => {
  if (!sessionToken) return
  const headers = new Headers({ 'x-sftp-session': sessionToken })
  const disconnect = () => fetch(apiUrl('/disconnect'), { method: 'POST', headers, keepalive: true }).catch(() => {})
  if (activeMarkerPath && !editorReadOnly) {
    releaseFileMarker(activeMarkerPath, true)
      .catch(() => {})
      .finally(disconnect)
  } else {
    disconnect()
  }
})
