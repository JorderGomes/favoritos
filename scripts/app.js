const STORAGE_KEY = 'bookMarkList';

// ==========================================
// 1. MODELO E ESTADO DA APLICAÇÃO
// ==========================================
function BookMark(id, name, url, visitCount = 0) {
    this.id = id;
    this.name = name;
    this.url = url;
    this.visitCount = visitCount;
}

let bookMarkList = [];
let targetBookmarkId = '';

// ==========================================
// 2. REFERÊNCIAS DO DOM
// ==========================================
const dom = {
    content: document.getElementById('main-content'),
    popupOverlay: document.getElementById('popup'),
    popupCreate: document.getElementById('popup-window'),
    popupEdit: document.getElementById('popup-edit'),
    popupDelete: document.getElementById('popup-delete'),

    btnAddLink: document.getElementById('add-link'),
    btnSaveCreate: document.getElementById('btn-save'),
    btnCancelCreate: document.getElementById('btn-cancel'),

    btnSaveEdit: document.getElementById('btn-save-edit'),
    btnCancelEdit: document.getElementById('btn-cancel-edit'),

    btnConfirmDelete: document.getElementById('btn-remove-fav'),
    btnCancelDelete: document.getElementById('btn-cancel-remove'),

    inputNewUrl: document.getElementById('new-bookmark-input'),
    inputEditName: document.getElementById('edit-bookmark-name'),
    inputEditUrl: document.getElementById('edit-bookmark-link'),
};

// ==========================================
// 3. FUNÇÕES UTILITÁRIAS
// ==========================================
function normalizeUrl(rawUrl) {
    const trimmed = (rawUrl || '').trim();
    if (!trimmed) return '';
    if (/^https?:\/\//i.test(trimmed)) {
        return trimmed;
    }
    return `https://${trimmed}`;
}

function getTitle(rawUrl) {
    const normalized = normalizeUrl(rawUrl);
    if (!normalized) return 'link';

    try {
        const hostname = new URL(normalized).hostname.replace(/^www\./i, '');
        const parts = hostname.split('.').filter(Boolean);

        if (parts.length === 0) return hostname;
        if (parts.length === 1) return parts[0];

        // Trata domínios compostos comuns (ex.: exemplo.com.br -> exemplo)
        const secondLevelSuffixes = ['com', 'org', 'net', 'gov', 'edu', 'co'];
        const penultimate = parts[parts.length - 2];
        if (parts.length >= 3 && secondLevelSuffixes.includes(penultimate)) {
            return parts[parts.length - 3];
        }

        // Retorna o nome principal antes do TLD (ex.: medium.com -> medium, term.ooo -> term)
        return parts[parts.length - 2];
    } catch {
        const withoutProtocol = rawUrl.replace(/^https?:\/\//i, '').replace(/^www\./i, '');
        const domainPart = withoutProtocol.split('/')[0];
        return domainPart.split('.')[0] || rawUrl;
    }
}

function createUuid() {
    return ([1e7] + -1e3 + -4e3 + -8e3 + -1e11).replace(/[018]/g, (c) =>
        (c ^ (crypto.getRandomValues(new Uint8Array(1))[0] & (15 >> (c / 4)))).toString(16)
    );
}

function findBookmarkById(id) {
    return bookMarkList.find((item) => item.id === id) || null;
}

// ==========================================
// 4. PERSISTÊNCIA E ORDENAÇÃO
// ==========================================
function saveToStorage() {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(bookMarkList));
}

function loadFromStorage() {
    const rawData = window.localStorage.getItem(STORAGE_KEY);
    if (!rawData) {
        bookMarkList = [];
        return;
    }

    try {
        const parsed = JSON.parse(rawData);
        bookMarkList = Array.isArray(parsed)
            ? parsed.map((item) => new BookMark(item.id, item.name, item.url, item.visitCount || 0))
            : [];
    } catch {
        bookMarkList = [];
    }
}

function getSortedBookmarks() {
    return [...bookMarkList].sort((a, b) => b.visitCount - a.visitCount);
}

// ==========================================
// 5. CONTROLE DE POP-UPS E TOAST DO CARD
// ==========================================
function closeAllPopups() {
    dom.popupOverlay.style.display = 'none';
    dom.popupCreate.style.display = 'none';
    dom.popupEdit.style.display = 'none';
    dom.popupDelete.style.display = 'none';
}

function openPopup(popupElement) {
    closeAllCardMenus();
    closeAllPopups();
    dom.popupOverlay.style.display = 'flex';
    popupElement.style.display = 'block';
}

function openCreatePopup() {
    dom.inputNewUrl.value = '';
    openPopup(dom.popupCreate);
    dom.inputNewUrl.focus();
}

function openEditPopup(id) {
    const bookmark = findBookmarkById(id);
    if (!bookmark) return;

    targetBookmarkId = id;
    dom.inputEditName.value = bookmark.name;
    dom.inputEditUrl.value = bookmark.url;
    openPopup(dom.popupEdit);
    dom.inputEditName.focus();
}

function openDeletePopup(id) {
    const bookmark = findBookmarkById(id);
    if (!bookmark) return;

    targetBookmarkId = id;
    openPopup(dom.popupDelete);
}

function closeAllCardMenus(exceptMenu = null) {
    dom.content.querySelectorAll('.card-toast-menu.open').forEach((menu) => {
        if (menu !== exceptMenu) {
            menu.classList.remove('open');
        }
    });
}

// ==========================================
// 6. OPERAÇÕES DE DADOS (CRUD E VISITAS)
// ==========================================
function handleCreateBookmark() {
    const normalizedUrl = normalizeUrl(dom.inputNewUrl.value);
    if (!normalizedUrl) return;

    const title = getTitle(normalizedUrl);
    const newBookmark = new BookMark(createUuid(), title, normalizedUrl, 0);

    bookMarkList.push(newBookmark);
    saveToStorage();
    renderBookmarks();
    closeAllPopups();
}

function handleSaveEdit() {
    const bookmark = findBookmarkById(targetBookmarkId);
    if (!bookmark) return;

    const updatedName = dom.inputEditName.value.trim();
    const updatedUrl = normalizeUrl(dom.inputEditUrl.value);

    if (!updatedUrl) return;

    bookmark.name = updatedName || getTitle(updatedUrl);
    bookmark.url = updatedUrl;

    saveToStorage();
    renderBookmarks();
    closeAllPopups();
    targetBookmarkId = '';
}

function handleConfirmDelete() {
    if (!targetBookmarkId) return;

    bookMarkList = bookMarkList.filter((item) => item.id !== targetBookmarkId);
    saveToStorage();
    renderBookmarks();
    closeAllPopups();
    targetBookmarkId = '';
}

function incrementVisits(id) {
    const bookmark = findBookmarkById(id);
    if (!bookmark) return;

    bookmark.visitCount += 1;
    saveToStorage();
    renderBookmarks();
}

// ==========================================
// 7. RENDERIZAÇÃO DA INTERFACE
// ==========================================
function createCardElement(item) {
    const card = document.createElement('div');
    card.id = item.id;
    card.classList.add('card');
    card.dataset.id = item.id;

    const menuBtn = document.createElement('button');
    menuBtn.type = 'button';
    menuBtn.classList.add('card-menu-btn');
    menuBtn.setAttribute('aria-label', `Opções de ${item.name}`);
    menuBtn.dataset.action = 'toggle-menu';
    menuBtn.innerHTML = '<i class="fas fa-ellipsis-v"></i>';

    const toastMenu = document.createElement('div');
    toastMenu.classList.add('card-toast-menu');

    const editBtn = document.createElement('button');
    editBtn.type = 'button';
    editBtn.classList.add('toast-action-btn');
    editBtn.dataset.action = 'edit';
    editBtn.innerHTML = '<i class="fas fa-pen"></i><span>Editar</span>';

    const deleteBtn = document.createElement('button');
    deleteBtn.type = 'button';
    deleteBtn.classList.add('toast-action-btn', 'delete-action');
    deleteBtn.dataset.action = 'delete';
    deleteBtn.innerHTML = '<i class="fas fa-trash"></i><span>Excluir</span>';

    toastMenu.append(editBtn, deleteBtn);

    const link = document.createElement('a');
    link.classList.add('link');
    link.href = item.url;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    link.dataset.action = 'visit';

    const cardContent = document.createElement('div');
    cardContent.classList.add('card-content');

    const label = document.createElement('span');
    label.classList.add('label');
    label.textContent = item.name;

    cardContent.appendChild(label);
    link.appendChild(cardContent);

    card.append(link, menuBtn, toastMenu);
    return card;
}

function renderBookmarks() {
    dom.content.replaceChildren();
    const sortedList = getSortedBookmarks();

    sortedList.forEach((item) => {
        dom.content.appendChild(createCardElement(item));
    });
}

// ==========================================
// 8. EVENTOS E INICIALIZAÇÃO
// ==========================================
function bindEvents() {
    dom.btnAddLink.addEventListener('click', openCreatePopup);
    dom.btnCancelCreate.addEventListener('click', closeAllPopups);
    dom.btnSaveCreate.addEventListener('click', handleCreateBookmark);

    dom.btnCancelEdit.addEventListener('click', closeAllPopups);
    dom.btnSaveEdit.addEventListener('click', handleSaveEdit);

    dom.btnCancelDelete.addEventListener('click', closeAllPopups);
    dom.btnConfirmDelete.addEventListener('click', handleConfirmDelete);

    dom.inputNewUrl.addEventListener('keydown', (event) => {
        if (event.key === 'Enter') {
            handleCreateBookmark();
        }
    });

    // Delegação de eventos para cards criados dinamicamente
    dom.content.addEventListener('click', (event) => {
        const actionTarget = event.target.closest('[data-action]');
        const card = event.target.closest('.card');
        if (!actionTarget || !card) return;

        const id = card.dataset.id;
        const action = actionTarget.dataset.action;

        if (action === 'toggle-menu') {
            event.preventDefault();
            event.stopPropagation();
            const toastMenu = card.querySelector('.card-toast-menu');
            const willOpen = !toastMenu.classList.contains('open');
            closeAllCardMenus(toastMenu);
            toastMenu.classList.toggle('open', willOpen);
            return;
        }

        if (action === 'edit') {
            event.preventDefault();
            openEditPopup(id);
            return;
        }

        if (action === 'delete') {
            event.preventDefault();
            openDeletePopup(id);
            return;
        }

        if (action === 'visit') {
            incrementVisits(id);
        }
    });

    // Fecha o toast do card ao clicar fora
    document.addEventListener('click', (event) => {
        if (!event.target.closest('.card')) {
            closeAllCardMenus();
        }
    });
}

function init() {
    loadFromStorage();
    renderBookmarks();
    bindEvents();
}

init();