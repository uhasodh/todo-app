(() => {
  'use strict';

  const STORAGE_KEY = 'todo-list.tasks';
  const REMOVE_ANIMATION_MS = 180;

  // Сохраняем ссылки на элементы, чтобы не искать их при каждой отрисовке.
  const elements = {
    form: document.getElementById('task-form'),
    input: document.getElementById('task-input'),
    formError: document.getElementById('form-error'),
    list: document.getElementById('task-list'),
    emptyState: document.getElementById('empty-state'),
    emptyTitle: document.getElementById('empty-title'),
    emptyDescription: document.getElementById('empty-description'),
    counter: document.getElementById('task-counter'),
    clearCompleted: document.getElementById('clear-completed'),
    storageWarning: document.getElementById('storage-warning'),
    filterButtons: Array.from(document.querySelectorAll('[data-filter]')),
  };

  const emptyMessages = {
    all: {
      title: 'Пока задач нет',
      description: 'Добавьте первую задачу — она сохранится в этом браузере.',
    },
    active: {
      title: 'Все задачи выполнены',
      description: 'Можно отдохнуть или добавить новый план.',
    },
    completed: {
      title: 'Выполненных задач пока нет',
      description: 'Отметьте задачу галочкой, когда закончите её.',
    },
  };

  let tasks = loadTasks();
  let currentFilter = 'all';

  function isStoredTask(value) {
    return value !== null
      && typeof value === 'object'
      && typeof value.id === 'string'
      && typeof value.text === 'string'
      && value.text.trim() !== ''
      && typeof value.completed === 'boolean';
  }

  function loadTasks() {
    // Ошибка хранилища не мешает работе: список продолжит работать в памяти.
    try {
      const savedTasks = localStorage.getItem(STORAGE_KEY);

      if (savedTasks === null) {
        return [];
      }

      const parsedTasks = JSON.parse(savedTasks);

      if (!Array.isArray(parsedTasks)) {
        throw new TypeError('Сохранённые задачи имеют неверный формат.');
      }

      return parsedTasks
        .filter(isStoredTask)
        .map(({ id, text, completed }) => ({ id, text, completed }));
    } catch (error) {
      console.warn('Не удалось загрузить задачи:', error);
      showStorageWarning('Не удалось загрузить сохранённые задачи. Список начат заново.');
      return [];
    }
  }

  function saveTasks() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(tasks));
      elements.storageWarning.hidden = true;
    } catch (error) {
      console.warn('Не удалось сохранить задачи:', error);
      showStorageWarning('Браузер не разрешил сохранение. Изменения останутся только до перезагрузки страницы.');
    }
  }

  function showStorageWarning(message) {
    elements.storageWarning.textContent = message;
    elements.storageWarning.hidden = false;
  }

  function createId() {
    return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
  }

  function getVisibleTasks() {
    if (currentFilter === 'active') {
      return tasks.filter((task) => !task.completed);
    }

    if (currentFilter === 'completed') {
      return tasks.filter((task) => task.completed);
    }

    return tasks;
  }

  function getTaskWord(count) {
    const lastTwoDigits = count % 100;
    const lastDigit = count % 10;

    if (lastTwoDigits >= 11 && lastTwoDigits <= 14) {
      return 'задач';
    }

    if (lastDigit === 1) {
      return 'задача';
    }

    if (lastDigit >= 2 && lastDigit <= 4) {
      return 'задачи';
    }

    return 'задач';
  }

  function updateSummary() {
    const remainingCount = tasks.filter((task) => !task.completed).length;
    const taskWord = getTaskWord(remainingCount);
    const verb = taskWord === 'задача' ? 'Осталась' : 'Осталось';

    elements.counter.textContent = `${verb} ${remainingCount} ${taskWord}`;
    elements.clearCompleted.disabled = !tasks.some((task) => task.completed);
  }

  function updateFilterButtons() {
    elements.filterButtons.forEach((button) => {
      const isActive = button.dataset.filter === currentFilter;
      button.classList.toggle('is-active', isActive);
      button.setAttribute('aria-pressed', String(isActive));
    });
  }

  function createTaskElement(task, isNew) {
    const item = document.createElement('li');
    item.className = 'task';
    item.dataset.taskId = task.id;
    item.classList.toggle('task--completed', task.completed);
    item.classList.toggle('task--entering', isNew);

    const label = document.createElement('label');
    label.className = 'task__label';

    const checkbox = document.createElement('input');
    checkbox.type = 'checkbox';
    checkbox.className = 'task__checkbox';
    checkbox.checked = task.completed;
    checkbox.setAttribute(
      'aria-label',
      task.completed ? `Снять отметку с задачи «${task.text}»` : `Выполнить задачу «${task.text}»`,
    );

    const text = document.createElement('span');
    text.className = 'task__text';
    // textContent безопасно отображает любые символы, введённые пользователем.
    text.textContent = task.text;

    const deleteButton = document.createElement('button');
    deleteButton.type = 'button';
    deleteButton.className = 'task__delete';
    deleteButton.dataset.action = 'delete';
    deleteButton.setAttribute('aria-label', `Удалить задачу «${task.text}»`);
    deleteButton.title = 'Удалить задачу';

    const deleteIcon = document.createElement('span');
    deleteIcon.setAttribute('aria-hidden', 'true');
    deleteIcon.textContent = '×';

    deleteButton.append(deleteIcon);
    label.append(checkbox, text);
    item.append(label, deleteButton);

    return item;
  }

  function render(addedTaskId = null) {
    const visibleTasks = getVisibleTasks();
    const fragment = document.createDocumentFragment();

    visibleTasks.forEach((task) => {
      fragment.append(createTaskElement(task, task.id === addedTaskId));
    });

    elements.list.replaceChildren(fragment);
    elements.list.hidden = visibleTasks.length === 0;
    elements.emptyState.hidden = visibleTasks.length !== 0;

    if (visibleTasks.length === 0) {
      const message = emptyMessages[currentFilter];
      elements.emptyTitle.textContent = message.title;
      elements.emptyDescription.textContent = message.description;
    }

    updateSummary();
    updateFilterButtons();
  }

  function normalizeTaskText(text) {
    return text.trim().toLowerCase();
  }

  function showInputError(message) {
    elements.formError.textContent = message;
    elements.formError.hidden = false;
    elements.input.setAttribute('aria-invalid', 'true');
    elements.input.focus();
  }

  function clearInputError() {
    elements.formError.hidden = true;
    elements.input.setAttribute('aria-invalid', 'false');
  }

  function handleAddTask(event) {
    event.preventDefault();
    const text = elements.input.value.trim();

    if (!text) {
      showInputError('Введите текст задачи.');
      return;
    }

    // Выполненные задачи тоже участвуют в проверке на дубликаты.
    const normalizedText = normalizeTaskText(text);
    const isDuplicate = tasks.some((task) => normalizeTaskText(task.text) === normalizedText);

    if (isDuplicate) {
      showInputError('Такая задача уже есть в списке');
      return;
    }

    const newTask = {
      id: createId(),
      text,
      completed: false,
    };

    tasks.push(newTask);
    // Новая активная задача всегда видна после добавления.
    currentFilter = 'all';
    clearInputError();
    saveTasks();
    render(newTask.id);

    elements.input.value = '';
    elements.input.focus();
  }

  function toggleTask(taskId) {
    const task = tasks.find((item) => item.id === taskId);

    if (!task) {
      return;
    }

    task.completed = !task.completed;
    saveTasks();
    render();
  }

  function removeTask(taskId, item) {
    if (item.classList.contains('task--removing')) {
      return;
    }

    // Данные обновляем сразу, а новую отрисовку ждём до конца CSS-анимации.
    tasks = tasks.filter((task) => task.id !== taskId);
    saveTasks();
    updateSummary();

    item.classList.add('task--removing');
    item.querySelectorAll('input, button').forEach((control) => {
      control.disabled = true;
    });

    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      render();
      return;
    }

    window.setTimeout(render, REMOVE_ANIMATION_MS);
  }

  function clearCompletedTasks() {
    tasks = tasks.filter((task) => !task.completed);
    saveTasks();
    render();
  }

  elements.form.addEventListener('submit', handleAddTask);

  elements.input.addEventListener('input', clearInputError);

  // Делегирование событий работает и для элементов, созданных после загрузки.
  elements.list.addEventListener('change', (event) => {
    const checkbox = event.target.closest('.task__checkbox');

    if (!checkbox) {
      return;
    }

    const item = checkbox.closest('[data-task-id]');
    toggleTask(item.dataset.taskId);
  });

  elements.list.addEventListener('click', (event) => {
    const deleteButton = event.target.closest('[data-action="delete"]');

    if (!deleteButton) {
      return;
    }

    const item = deleteButton.closest('[data-task-id]');
    removeTask(item.dataset.taskId, item);
  });

  elements.filterButtons.forEach((button) => {
    button.addEventListener('click', () => {
      currentFilter = button.dataset.filter;
      render();
    });
  });

  elements.clearCompleted.addEventListener('click', clearCompletedTasks);

  render();
})();
