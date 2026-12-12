<div>
  <a href="links">Links</a>
</div>
<details style="margin-bottom: 10px;">
  <summary>More</summary>
  <a href="https://drive.google.com/drive/u/0/folders/1_DT_8NO5SccdMao0CFK_FA5RIi7ej27o">People</a>,
  <a href="https://docs.google.com/document/d/1KcvsQqwDewaJvFqQD-4nBWN4j8iT2_bMr9-Ml8_MdWE/edit?usp=drivesdk">Neeti Vocab</a>, <br/>
  <a id="tg-aau-coach">Aau - Coach 🚀</a>,
  <a href="https://drive.google.com/drive/folders/1YfGOPeb3EN0oe1pFxRXoajc66kJxXalC">Essays</a>,
  <a href="https://drive.google.com/drive/folders/1hWJoX49yG1wbrKPNigWMz-mYZkJ6EMXc">Mantras</a>,
  <a href="https://lineflow.mypot.in">Lineflow</a>
</details>


<a href="/ex">Web Code Explorer</a>,
<a href="/file-explorer">File Explorer</a>,
<a href="/milkdown-hello-world">Crepe Editor (Feature-rich Milkdown Editor)</a>



<section class="pomodoro-tasks" aria-labelledby="pomodoro-tasks-title">
  <div id="pomodoro-task-header">
    <div id="pomodoro-tasks-title"><strong>Tasks</strong></div>
    <button id="clear-stale-alarms" type="button">Clear stale</button>
    <button id="create-pomodoro-task" type="button" aria-label="Create task" title="Create task">+</button>
  </div>
  <button id="stop-pomodoro-audio" type="button" hidden>Stop audio</button>
  <span id="pomodoro-completed-task-name" hidden></span>
  <div id="pomodoro-task-list" aria-live="polite"></div>
  <audio id="pomodoro-completed-audio" src="{{ '/media/pomodoro-completed.wav' | relative_url }}" preload="auto"></audio>

  <hr style="height: 0.1rem">

  <form id="add-pomodoro-task-form">
    <input id="new-pomodoro-task-name" type="text" placeholder="Task name" aria-label="Task name" required>
    <button type="submit" id="add-pomodoro-task-button">Add task</button>
    <button type="submit" id="start-pomodoro-task-button">Start task</button>
  </form>

  <div class="pomodoro-duration" aria-label="Pomodoro duration">
    <label>Duration: <input id="pomodoro-minutes" type="number" min="0" value="25" aria-label="Minutes"> min</label>
    <label><input id="pomodoro-seconds" type="number" min="0" max="59" value="0" aria-label="Seconds"> sec</label>
  </div>

  <br/>
  <br/>

  <button id="choose-pomodoro-alarm-file" type="button">Choose alarm JSON</button>
  <span id="pomodoro-alarm-file-status" role="status" aria-live="polite"></span>
  <div style="margin-top: 0.5rem;">
    <label><input id="pomodoro-audio-toggle" type="checkbox" checked> Play audio (via web)</label>
  </div>
  <button id="download-pomodoro-tasks" type="button">Download tasks (.txt)</button>
</section>

<details>
  <summary>More</summary>
  <a href="/home2">Home2</a>
  <a href="/home3">Home3</a>
  <section class="page-load-tracker" aria-labelledby="page-load-tracker-title">
    <div style="font-weight: bold;" id="page-load-tracker-title">Launcher Page Refresh Behavior (Testing)</div>
    <div id="page-load-notification" class="page-load-notification" role="status" aria-live="polite">
      Page loaded! (<strong id="page-load-countdown">10</strong> seconds)
    </div>
    <p class="page-load-count">
      Refreshes: <strong id="page-load-count-value">0</strong>
    </p>
    <button id="clear-page-load-data" type="button">Clear load count and history</button>
    <div style="margin-top: 2rem; font-weight: bold; text-decoration: underline;">Page load history</div>
    <p id="page-load-history-empty" hidden>No page loads recorded yet.</p>
    <ol id="page-load-history" class="page-load-history" aria-live="polite"></ol>
  </section>
</details>

<style>
  .page-load-tracker {
    max-width: 42rem;
    color: #8c959f;
  }

  .page-load-notification {
    display: inline-block;
    margin: 1rem 0;
    padding: 0.8rem 1rem;
    border: 1px solid #1f883d;
    border-radius: 6px;
    background: #dafbe1;
    color: inherit;
  }

  .page-load-tracker button {
    color: inherit;
  }

  .page-load-history {
    padding-left: 1.5rem;
  }

  .page-load-history li {
    margin: 0.35rem 0;
  }
</style>

<script>
  (() => {
    const link = document.getElementById('tg-aau-coach');
    link.href =  (window.innerWidth < 600) ? 'tg://resolve?domain=aau3bot' : 'https://t.me/aau3bot';

    const storageKeys = {
      count: 'home-page-load-count',
      history: 'home-page-load-history'
    };

    const countElement = document.getElementById('page-load-count-value');
    const historyElement = document.getElementById('page-load-history');
    const emptyHistoryElement = document.getElementById('page-load-history-empty');
    const clearButton = document.getElementById('clear-page-load-data');
    const notificationElement = document.getElementById('page-load-notification');
    const countdownElement = document.getElementById('page-load-countdown');

    const getStoredHistory = () => {
      try {
        const history = JSON.parse(localStorage.getItem(storageKeys.history) || '[]');
        return Array.isArray(history) ? history : [];
      } catch {
        return [];
      }
    };

    const formatLoadTime = (timestamp) => {
      const loadDate = new Date(timestamp);
      const date = loadDate.toLocaleDateString('en-GB', {
        day: 'numeric',
        month: 'short'
      });
      const time = loadDate.toLocaleTimeString('en-GB', {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit'
      });

      return `${date}, ${time}`;
    };

    const renderHistory = (history) => {
      historyElement.replaceChildren();
      emptyHistoryElement.hidden = history.length > 0;

      history.forEach((timestamp) => {
        const item = document.createElement('li');
        item.textContent = formatLoadTime(timestamp);
        historyElement.appendChild(item);
      });
    };

    let loadCount = 0;
    let loadHistory = [];

    try {
      loadCount = Number.parseInt(localStorage.getItem(storageKeys.count) || '0', 10) || 0;
      loadHistory = getStoredHistory();

      loadCount += 1;
      loadHistory.unshift(new Date().toISOString());

      localStorage.setItem(storageKeys.count, String(loadCount));
      localStorage.setItem(storageKeys.history, JSON.stringify(loadHistory));
    } catch {
      // The page still works if localStorage is unavailable (for example, private browsing).
      loadCount = 1;
      loadHistory = [new Date().toISOString()];
    }

    countElement.textContent = loadCount;
    renderHistory(loadHistory);

    clearButton.addEventListener('click', () => {
      try {
        localStorage.removeItem(storageKeys.count);
        localStorage.removeItem(storageKeys.history);
      } catch {
        // Keep the in-memory view clear even when storage cannot be updated.
      }

      loadCount = 0;
      loadHistory = [];
      countElement.textContent = loadCount;
      renderHistory(loadHistory);
    });

    let secondsRemaining = 10;
    const countdownTimer = window.setInterval(() => {
      secondsRemaining -= 1;
      countdownElement.textContent = secondsRemaining;

      if (secondsRemaining === 0) {
        window.clearInterval(countdownTimer);
        notificationElement.hidden = true;
      }
    }, 1000);
  })();
</script>

<style>
  .pomodoro-tasks {
    margin-bottom: 2rem;
    color: #8c959f;
  }

  .pomodoro-tasks form,
  .pomodoro-duration,
  .pomodoro-task {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    margin-top: 0.5rem;
  }

  .pomodoro-task {
    flex-wrap: wrap;
  }

  .pomodoro-tasks input[type="number"] {
    width: 3ch;
    appearance: textfield;
    field-sizing: content;
  }

  .pomodoro-tasks input[type="number"]::-webkit-inner-spin-button,
  .pomodoro-tasks input[type="number"]::-webkit-outer-spin-button {
    margin: 0;
    -webkit-appearance: none;
  }

  #pomodoro-task-list {
    margin-bottom: 1rem;
  }

  #pomodoro-task-header {
    display: flex;
    align-items: center;
    gap: 0.5rem;
  }

  #pomodoro-tasks-title {
    margin-right: auto;
  }

  #clear-stale-alarms {
    padding: 0.15rem 0.4rem;
    font-size: 0.75rem;
  }

  #create-pomodoro-task {
    padding: 0 0.35rem;
    font-size: 1rem;
    line-height: 1.2;
  }

  .pomodoro-task-name {
    flex: 0 0 100%;
    width: 100%;
    box-sizing: border-box;
    min-height: 2.25rem;
    resize: none;
    overflow: hidden;
    overflow-wrap: anywhere;
  }

  .pomodoro-task.is-running {
    padding: 0.4rem;
    border-left: 3px solid #ff8fc5;
    border-radius: 4px;
    background: #ffbcdd;
  }

  .pomodoro-task-time {
    white-space: nowrap;
  }

  .pomodoro-task.is-running .pomodoro-task-time {
    color: #ff1744;
  }

  .pomodoro-tasks button {
    border: 1px solid #8c959f;
    border-radius: 4px;
    color: inherit;
  }

  #add-pomodoro-task-form button {
    font-size: 0.9rem;
  }

  #stop-pomodoro-audio {
    border-color: #ff1744;
    background: #ff1744;
    color: #fff;
  }

  #pomodoro-completed-task-name {
    color: #ff1744;
  }

  .pomodoro-drag-handle {
    cursor: grab;
    user-select: none;
    font-size: 1.1rem;
    line-height: 1;
    color: #8c959f;
    padding: 0 0.2rem;
    touch-action: none;
    margin-left: auto;
  }

  .pomodoro-drag-handle:active {
    cursor: grabbing;
  }

  .pomodoro-move-to-top {
    margin-left: 10px;
  }

  .pomodoro-task.is-dragging {
    opacity: 0.4;
  }

  .pomodoro-task.drag-over-above {
    border-top: 2px solid #ff8fc5;
  }

  .pomodoro-task.drag-over-below {
    border-bottom: 2px solid #ff8fc5;
  }
</style>

<script>
  (() => {
    const storageKey = 'home-pomodoro-tasks';
    const settingsKey = 'home-pomodoro-duration';
    const audioEnabledKey = 'home-pomodoro-audio-enabled';
    const taskForm = document.getElementById('add-pomodoro-task-form');
    const taskNameInput = document.getElementById('new-pomodoro-task-name');
    const createTaskButton = document.getElementById('create-pomodoro-task');
    const downloadTasksButton = document.getElementById('download-pomodoro-tasks');
    const minutesInput = document.getElementById('pomodoro-minutes');
    const secondsInput = document.getElementById('pomodoro-seconds');
    const audioToggle = document.getElementById('pomodoro-audio-toggle');
    const taskList = document.getElementById('pomodoro-task-list');
    const completionAudio = document.getElementById('pomodoro-completed-audio');
    const chooseAlarmFileButton = document.getElementById('choose-pomodoro-alarm-file');
    const stopAudioButton = document.getElementById('stop-pomodoro-audio');
    const clearStaleAlarmsButton = document.getElementById('clear-stale-alarms');
    const completedTaskName = document.getElementById('pomodoro-completed-task-name');
    const alarmFileStatus = document.getElementById('pomodoro-alarm-file-status');
    let completionAudioTimer;
    let isCompletionAudioPlaying = false;
    let alarmFileHandle;
    let alarmEntries = [];
    let alarmWriteQueue = Promise.resolve();

    createTaskButton.addEventListener('click', () => {
      taskNameInput.scrollIntoView({ behavior: 'smooth', block: 'center' });
      taskNameInput.focus({ preventScroll: true });
    });

    downloadTasksButton.addEventListener('click', () => {
      const taskNames = tasks.map((task) => task.name).join('\n'.repeat(11));
      const file = new Blob([taskNames], { type: 'text/plain;charset=utf-8' });
      const downloadUrl = URL.createObjectURL(file);
      const downloadLink = document.createElement('a');
      downloadLink.href = downloadUrl;
      downloadLink.download = 'tasks.txt';
      document.body.appendChild(downloadLink);
      downloadLink.click();
      downloadLink.remove();
      window.setTimeout(() => URL.revokeObjectURL(downloadUrl), 1000);
    });

    const openAlarmHandleDatabase = () => new Promise((resolve, reject) => {
      const request = indexedDB.open('home-pomodoro-storage', 1);
      request.onupgradeneeded = () => request.result.createObjectStore('handles');
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });

    const saveAlarmFileHandle = async (handle) => {
      const database = await openAlarmHandleDatabase();
      await new Promise((resolve, reject) => {
        const transaction = database.transaction('handles', 'readwrite');
        transaction.objectStore('handles').put(handle, 'alarm-file');
        transaction.oncomplete = resolve;
        transaction.onerror = () => reject(transaction.error);
      });
      database.close();
    };

    const getSavedAlarmFileHandle = async () => {
      const database = await openAlarmHandleDatabase();
      const handle = await new Promise((resolve, reject) => {
        const request = database.transaction('handles').objectStore('handles').get('alarm-file');
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
      });
      database.close();
      return handle;
    };

    const readAlarmFile = async () => {
      if (!alarmFileHandle) return;
      const file = await alarmFileHandle.getFile();
      try {
        const data = JSON.parse(await file.text());
        alarmEntries = Array.isArray(data.alarms) ? data.alarms : [];
      } catch {
        alarmEntries = [];
      }
    };

    const writeAlarmFile = async () => {
      if (!alarmFileHandle) return;
      const writable = await alarmFileHandle.createWritable();
      await writable.write(`${JSON.stringify({ alarms: alarmEntries }, null, 2)}\n`);
      await writable.close();
    };

    const queueAlarmFileWrite = () => {
      alarmWriteQueue = alarmWriteQueue
        .then(writeAlarmFile)
        .catch(() => {
          alarmFileStatus.textContent = 'Could not update alarm JSON file.';
        });
      return alarmWriteQueue;
    };

    const addAlarmEntry = (task) => {
      alarmEntries = alarmEntries.filter((entry) => entry.taskId !== task.id);
      const targetDate = new Date(task.endsAt);
      const istParts = Object.fromEntries(new Intl.DateTimeFormat('en-IN', {
        timeZone: 'Asia/Kolkata',
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        hour12: true
      }).formatToParts(targetDate).map(({ type, value }) => [type, value]));

      alarmEntries.push({
        taskId: task.id,
        taskName: task.name,
        targetAlarmTime: targetDate.toISOString(),
        targetAlarmTimeIST: `${istParts.day} ${istParts.month} ${istParts.year}, ${istParts.hour}:${istParts.minute}:${istParts.second} ${istParts.dayPeriod} IST`
      });
      queueAlarmFileWrite();
    };

    const removeAlarmEntry = (taskId) => {
      alarmEntries = alarmEntries.filter((entry) => entry.taskId !== taskId);
      return queueAlarmFileWrite();
    };

    const removePassedAlarmEntries = () => {
      const now = Date.now();
      alarmEntries = alarmEntries.filter((entry) => {
        const targetTime = Date.parse(entry.targetAlarmTime);
        return Number.isNaN(targetTime) || targetTime > now;
      });
      queueAlarmFileWrite();
    };

    chooseAlarmFileButton.addEventListener('click', async () => {
      if (!window.showSaveFilePicker) {
        alarmFileStatus.textContent = 'File System Access API is not supported in this browser.';
        return;
      }

      try {
        alarmFileHandle = await window.showSaveFilePicker({
          suggestedName: 'pomodoro-alarms.json',
          types: [{
            description: 'JSON files',
            accept: { 'application/json': ['.json'] }
          }]
        });
        await saveAlarmFileHandle(alarmFileHandle);
        await readAlarmFile();
        await queueAlarmFileWrite();
        alarmFileStatus.textContent = 'Alarm JSON file connected.';
      } catch (error) {
        if (error.name !== 'AbortError') alarmFileStatus.textContent = 'Could not connect alarm JSON file.';
      }
    });

    const restoreAlarmFileHandle = async () => {
      if (!window.indexedDB) return;

      try {
        const savedHandle = await getSavedAlarmFileHandle();
        if (!savedHandle) return;

        alarmFileHandle = savedHandle;
        const permission = await savedHandle.queryPermission({ mode: 'readwrite' });
        if (permission !== 'granted') {
          alarmFileStatus.textContent = 'Start a task to grant alarm file permission.';
          return;
        }

        await readAlarmFile();
        alarmFileStatus.textContent = 'Alarm JSON file connected.';
      } catch {
        alarmFileStatus.textContent = 'Tap Choose alarm JSON to reconnect the file.';
      }
    };

    const ensureAlarmFilePermission = async () => {
      if (!alarmFileHandle) return false;

      try {
        const permission = await alarmFileHandle.requestPermission({ mode: 'readwrite' });
        if (permission !== 'granted') return false;

        await readAlarmFile();
        alarmFileStatus.textContent = 'Alarm JSON file connected.';
        return true;
      } catch {
        alarmFileStatus.textContent = 'Could not access alarm JSON file.';
        return false;
      }
    };

    restoreAlarmFileHandle();

    const stopCompletionAudio = () => {
      window.clearTimeout(completionAudioTimer);
      isCompletionAudioPlaying = false;
      completionAudio.pause();
      completionAudio.currentTime = 0;
      stopAudioButton.hidden = true;
      completedTaskName.hidden = true;
    };

    const playCompletionAudio = (taskName) => {
      stopCompletionAudio();
      isCompletionAudioPlaying = true;
      stopAudioButton.hidden = false;
      completedTaskName.textContent = `(${taskName})`;
      completedTaskName.hidden = false;

      if (!audioToggle.checked) return;

      const playNext = () => {
        if (!isCompletionAudioPlaying) return;
        completionAudio.currentTime = 0;
        completionAudio.play().catch(stopCompletionAudio);
      };

      completionAudio.onended = () => {
        if (isCompletionAudioPlaying) {
          completionAudioTimer = window.setTimeout(playNext, 5000);
        }
      };

      playNext();
    };

    stopAudioButton.addEventListener('click', () => {
      stopCompletionAudio();
      removePassedAlarmEntries();
    });

    clearStaleAlarmsButton.addEventListener('click', async () => {
      if (!alarmFileHandle) {
        alarmFileStatus.textContent = 'Choose alarm JSON before clearing stale alarms.';
        return;
      }
      if (!await ensureAlarmFilePermission()) return;
      removePassedAlarmEntries();
    });

    const readStoredValue = (key, fallback) => {
      try {
        return JSON.parse(localStorage.getItem(key)) ?? fallback;
      } catch {
        return fallback;
      }
    };

    let tasks = readStoredValue(storageKey, []);
    if (!Array.isArray(tasks)) tasks = [];

    const savedDuration = readStoredValue(settingsKey, { minutes: 25, seconds: 0 });
    minutesInput.value = Math.max(0, Number(savedDuration.minutes) || 0);
    secondsInput.value = Math.min(59, Math.max(0, Number(savedDuration.seconds) || 0));

    const savedAudioEnabled = readStoredValue(audioEnabledKey, true);
    audioToggle.checked = Boolean(savedAudioEnabled);

    audioToggle.addEventListener('change', () => {
      try {
        localStorage.setItem(audioEnabledKey, JSON.stringify(audioToggle.checked));
      } catch {
        // Ignore storage errors
      }
      if (!audioToggle.checked) {
        completionAudio.pause();
        completionAudio.currentTime = 0;
      }
    });

    const save = () => {
      try {
        localStorage.setItem(storageKey, JSON.stringify(tasks));
        localStorage.setItem(settingsKey, JSON.stringify({
          minutes: Number(minutesInput.value) || 0,
          seconds: Number(secondsInput.value) || 0
        }));
      } catch {
        // The current session remains usable if localStorage is unavailable.
      }
    };

    const getDurationInSeconds = () => {
      const minutes = Math.max(0, Number.parseInt(minutesInput.value, 10) || 0);
      const seconds = Math.min(59, Math.max(0, Number.parseInt(secondsInput.value, 10) || 0));
      minutesInput.value = minutes;
      secondsInput.value = seconds;
      return (minutes * 60) + seconds;
    };

    const formatTime = (totalSeconds) => {
      const minutes = Math.floor(totalSeconds / 60);
      const seconds = totalSeconds % 60;
      return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
    };

    const getRemainingSeconds = (task) => {
      if (!task.running || !task.endsAt) return task.remainingSeconds || 0;
      return Math.max(0, Math.ceil((task.endsAt - Date.now()) / 1000));
    };

    const completeFinishedTasks = () => {
      let changed = false;
      tasks.forEach((task) => {
        if (task.running && getRemainingSeconds(task) === 0) {
          task.running = false;
          task.endsAt = null;
          task.durationSeconds = task.durationSeconds || getDurationInSeconds();
          task.remainingSeconds = task.durationSeconds;
          task.pomodoros = (task.pomodoros || 0) + 1;
          playCompletionAudio(task.name);
          changed = true;
        }
      });
      return changed;
    };

    const render = () => {
      taskList.replaceChildren();

      const runningTasks = tasks.filter((t) => t.running);
      const idleTasks = tasks.filter((t) => !t.running);
      const sortedTasks = [...runningTasks, ...idleTasks];

      sortedTasks.forEach((task) => {
        const row = document.createElement('div');
        row.className = `pomodoro-task${task.running ? ' is-running' : ''}`;
        row.dataset.taskId = task.id;
        row.draggable = true;

        const handle = document.createElement('span');
        handle.className = 'pomodoro-drag-handle';
        handle.textContent = '⋮⋮';
        handle.title = 'Drag to reorder';
        handle.setAttribute('aria-label', `Drag handle for ${task.name}`);

        const moveToTopButton = document.createElement('button');
        moveToTopButton.type = 'button';
        moveToTopButton.className = 'pomodoro-move-to-top';
        moveToTopButton.textContent = '↑';
        moveToTopButton.title = 'Move to top';
        moveToTopButton.setAttribute('aria-label', `Move ${task.name} to top`);
        moveToTopButton.addEventListener('click', () => {
          const taskGroup = task.running ? runningTasks : idleTasks;
          const reorderedGroup = [task, ...taskGroup.filter((groupTask) => groupTask.id !== task.id)];
          tasks = task.running
            ? [...reorderedGroup, ...idleTasks]
            : [...runningTasks, ...reorderedGroup];
          tasks.forEach((savedTask) => delete savedTask.moveToTop);
          save();
          render();
        });

        row.addEventListener('dragstart', (event) => {
          event.dataTransfer.setData('text/plain', task.id);
          event.dataTransfer.effectAllowed = 'move';
          row.classList.add('is-dragging');
        });

        row.addEventListener('dragend', () => {
          row.classList.remove('is-dragging');
          taskList.querySelectorAll('.pomodoro-task').forEach((r) => {
            r.classList.remove('drag-over-above', 'drag-over-below');
          });
        });

        row.addEventListener('dragover', (event) => {
          event.preventDefault();
          event.dataTransfer.dropEffect = 'move';
          const bounding = row.getBoundingClientRect();
          const offset = event.clientY - bounding.top;
          if (offset < bounding.height / 2) {
            row.classList.add('drag-over-above');
            row.classList.remove('drag-over-below');
          } else {
            row.classList.add('drag-over-below');
            row.classList.remove('drag-over-above');
          }
        });

        row.addEventListener('dragleave', () => {
          row.classList.remove('drag-over-above', 'drag-over-below');
        });

        row.addEventListener('drop', (event) => {
          event.preventDefault();
          row.classList.remove('drag-over-above', 'drag-over-below');
          const draggedId = event.dataTransfer.getData('text/plain');
          if (!draggedId || draggedId === task.id) return;

          const draggedIndex = tasks.findIndex((t) => t.id === draggedId);
          if (draggedIndex === -1) return;

          const [draggedTask] = tasks.splice(draggedIndex, 1);
          let targetIndex = tasks.findIndex((t) => t.id === task.id);

          const bounding = row.getBoundingClientRect();
          const offset = event.clientY - bounding.top;
          if (offset >= bounding.height / 2) {
            targetIndex += 1;
          }

          tasks.splice(targetIndex, 0, draggedTask);
          save();
          render();
        });

        let activeTouchRow = null;

        handle.addEventListener('touchstart', () => {
          activeTouchRow = row;
          row.classList.add('is-dragging');
        }, { passive: true });

        handle.addEventListener('touchmove', (event) => {
          if (!activeTouchRow) return;
          const touch = event.touches[0];
          const targetElement = document.elementFromPoint(touch.clientX, touch.clientY);
          const targetRow = targetElement ? targetElement.closest('.pomodoro-task') : null;

          taskList.querySelectorAll('.pomodoro-task').forEach((r) => {
            r.classList.remove('drag-over-above', 'drag-over-below');
          });

          if (targetRow && targetRow !== row) {
            const bounding = targetRow.getBoundingClientRect();
            const offset = touch.clientY - bounding.top;
            if (offset < bounding.height / 2) {
              targetRow.classList.add('drag-over-above');
            } else {
              targetRow.classList.add('drag-over-below');
            }
          }
        }, { passive: true });

        handle.addEventListener('touchend', (event) => {
          if (!activeTouchRow) return;
          row.classList.remove('is-dragging');
          activeTouchRow = null;

          const touch = event.changedTouches[0];
          const targetElement = document.elementFromPoint(touch.clientX, touch.clientY);
          const targetRow = targetElement ? targetElement.closest('.pomodoro-task') : null;

          if (targetRow && targetRow !== row) {
            const targetTaskId = targetRow.dataset.taskId;
            const draggedIndex = tasks.findIndex((t) => t.id === task.id);
            let targetIndex = tasks.findIndex((t) => t.id === targetTaskId);

            if (draggedIndex !== -1 && targetIndex !== -1) {
              const [draggedTask] = tasks.splice(draggedIndex, 1);
              const bounding = targetRow.getBoundingClientRect();
              const offset = touch.clientY - bounding.top;
              if (offset >= bounding.height / 2) {
                targetIndex += 1;
              }
              tasks.splice(targetIndex, 0, draggedTask);
              save();
              render();
              return;
            }
          }

          taskList.querySelectorAll('.pomodoro-task').forEach((r) => {
            r.classList.remove('drag-over-above', 'drag-over-below');
          });
        });

        const name = document.createElement('textarea');
        name.className = 'pomodoro-task-name';
        name.rows = 1;
        name.value = task.name;
        name.setAttribute('aria-label', 'Rename task');
        const resizeTaskName = () => {
          name.style.height = 'auto';
          name.style.height = `${name.scrollHeight}px`;
        };
        name.addEventListener('input', () => {
          const newName = name.value.trim();
          if (newName) task.name = newName;
          else name.value = task.name;
          save();
          resizeTaskName();
        });

        const timer = document.createElement('span');
        timer.className = 'pomodoro-task-time';
        const remainingSeconds = getRemainingSeconds(task);

        if (task.running) {
          timer.dataset.taskId = task.id;
          timer.textContent = formatTime(remainingSeconds);
        } else {
          const minutes = document.createElement('input');
          minutes.type = 'number';
          minutes.min = '0';
          minutes.value = Math.floor(remainingSeconds / 60);
          minutes.setAttribute('aria-label', `${task.name} minutes`);

          const seconds = document.createElement('input');
          seconds.type = 'number';
          seconds.min = '0';
          seconds.max = '59';
          seconds.value = remainingSeconds % 60;
          seconds.setAttribute('aria-label', `${task.name} seconds`);

          const updateTaskDuration = () => {
            const duration = (Math.max(0, Number.parseInt(minutes.value, 10) || 0) * 60)
              + Math.min(59, Math.max(0, Number.parseInt(seconds.value, 10) || 0));
            task.durationSeconds = duration;
            task.remainingSeconds = duration;
            save();
            render();
          };

          minutes.addEventListener('change', updateTaskDuration);
          seconds.addEventListener('change', updateTaskDuration);
          timer.append(minutes, document.createTextNode(':'), seconds);
        }

        const count = document.createElement('span');
        count.textContent = `P. ${task.pomodoros || 0}`;

        const control = document.createElement('button');
        control.type = 'button';
        control.textContent = task.running ? 'Stop' : 'Start';
        control.addEventListener('click', async () => {
          if (task.running) {
            task.remainingSeconds = getRemainingSeconds(task);
            task.running = false;
            task.endsAt = null;
            const canWriteAlarm = alarmFileHandle
              ? await ensureAlarmFilePermission()
              : false;
            if (canWriteAlarm) removeAlarmEntry(task.id);
          } else {
            const canWriteAlarm = alarmFileHandle
              ? await ensureAlarmFilePermission()
              : false;
            const duration = task.remainingSeconds || getDurationInSeconds();
            if (duration === 0) return;
            task.remainingSeconds = duration;
            task.running = true;
            task.endsAt = Date.now() + (duration * 1000);
            if (canWriteAlarm) addAlarmEntry(task);
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }
          save();
          render();
        });

        const resetButton = document.createElement('button');
        resetButton.type = 'button';
        resetButton.textContent = '↻';
        resetButton.setAttribute('aria-label', `Reset ${task.name} timer`);
        resetButton.addEventListener('click', () => {
          task.running = false;
          task.endsAt = null;
          task.durationSeconds = task.durationSeconds || getDurationInSeconds();
          task.remainingSeconds = task.durationSeconds;
          save();
          render();
        });

        const deleteButton = document.createElement('button');
        deleteButton.type = 'button';
        deleteButton.textContent = 'x';
        deleteButton.setAttribute('aria-label', `Delete ${task.name}`);
        deleteButton.addEventListener('click', async () => {
          if (alarmFileHandle) {
            const canWriteAlarm = await ensureAlarmFilePermission();
            if (canWriteAlarm) {
              await removeAlarmEntry(task.id);
            } else {
              alarmFileStatus.textContent = 'Could not remove task alarm from the JSON file.';
            }
          }

          tasks = tasks.filter((savedTask) => savedTask.id !== task.id);
          save();
          render();
        });

        row.append(name, timer, count, control, resetButton, deleteButton, moveToTopButton, handle);
        taskList.appendChild(row);
        window.requestAnimationFrame(resizeTaskName);
      });
    };

    taskForm.addEventListener('submit', async (event) => {
      event.preventDefault();
      const name = taskNameInput.value.trim();
      const duration = getDurationInSeconds();
      if (!name || duration === 0) return;

      const shouldStart = Boolean(
        event.submitter && (
          event.submitter.id === 'start-pomodoro-task-button' ||
          event.submitter.textContent.trim().toLowerCase().includes('start')
        )
      );

      const newTask = {
        id: `${Date.now()}-${Math.random()}`,
        name,
        pomodoros: 0,
        durationSeconds: duration,
        remainingSeconds: duration,
        running: false,
        endsAt: null
      };

      if (shouldStart) {
        const canWriteAlarm = alarmFileHandle
          ? await ensureAlarmFilePermission()
          : false;
        newTask.running = true;
        newTask.endsAt = Date.now() + (duration * 1000);
        if (canWriteAlarm) addAlarmEntry(newTask);
      }

      tasks.push(newTask);
      taskNameInput.value = '';
      minutesInput.value = 25;
      secondsInput.value = 0;
      save();
      render();
      if (shouldStart) window.scrollTo({ top: 0, behavior: 'smooth' });
    });

    [minutesInput, secondsInput].forEach((input) => {
      input.addEventListener('change', () => {
        getDurationInSeconds();
        save();
      });
    });

    completeFinishedTasks();
    save();
    render();

    const updateRunningTimers = () => {
      taskList.querySelectorAll('.pomodoro-task-time[data-task-id]').forEach((timer) => {
        const task = tasks.find((savedTask) => savedTask.id === timer.dataset.taskId);
        if (task?.running) timer.textContent = formatTime(getRemainingSeconds(task));
      });
    };

    window.setInterval(() => {
      const changed = completeFinishedTasks();
      if (changed) {
        save();
        render();
      } else {
        updateRunningTimers();
      }
    }, 1000);
  })();
</script>
