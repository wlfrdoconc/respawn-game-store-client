// Helpers every page uses: starting a page, messages, dialogs and the unsaved
// changes check.

const HOME_TITLE = "Respawn | Great games never get old";

// Swaps in a fresh page. After an await, check root.isConnected before drawing,
// so a slow answer never lands on top of a page the shopper has moved on to.
function startPage(id, title) {
    document.title = title ? `${title} | Respawn` : HOME_TITLE;

    const main = document.getElementById('main');
    const hadFocus = main.contains(document.activeElement);
    const root = document.createElement('div');

    root.id = id;
    main.replaceChildren(root);
    window.scrollTo({ top: 0, behavior: 'instant' });

    if (hadFocus) main.focus({ preventScroll: true });

    return root;
}

// Only shows a loading state if the wait is long enough to notice.
function showLoadingSoon(root, html) {
    return setTimeout(() => {
        if (root.isConnected && !root.hasChildNodes()) root.innerHTML = html;
    }, 150);
}

// Redraws without losing the shopper's place. Mark controls with data-focus-key.
function redraw(root, html) {
    const key = root.contains(document.activeElement)
        ? document.activeElement.dataset.focusKey
        : null;

    root.innerHTML = html;

    if (!key) return;

    const same = [...root.querySelectorAll('[data-focus-key]')]
        .find(element => element.dataset.focusKey === key);

    const target = same?.disabled
        ? same.parentElement.querySelector('button:not(:disabled)')
        : same;

    (target || focusPlace())
        .focus({ preventScroll: true });
}

/* Messages from the knight. Actions are written in the code, never typed by a user. */

// actions: { label, address } for a link, or { label, action } for a button
// knight: which picture of him to show, from images/branding/poses.
async function showMessage(root, message) {
    const html = await templateBuilder.render('message', {
        level: 2, heading: "", role: "", didYouMean: "", knight: "lost",
        ...message,
        actions: (message.actions || []).map(
            action => ({ address: "", action: "", outline: false, ...action })
        )
    });

    if (!root.isConnected) return;

    root.innerHTML = html;
    pageReady();
}

function showStoreOffline(root, heading = "") {
    root.classList.add('page');

    return showMessage(root, {
        role: "alert",
        heading,
        knight: "offline",
        title: "The store isn’t answering.",
        text: "It’s us, not you. Your cart is safe. Give it a moment, then try again.",
        actions: [{ label: "Try again", action: "openPage()" }]
    });
}

function isSignedOutError(error) {
    return [401, 403].includes(error.response?.status);
}

/* Dialogs. The browser's own dialog handles Escape, focus and the page behind. */

// host is the element it goes in. Opening a second one in the same place replaces
// the first.
function openDialog(html, {
    label, className = "dialog", host = 'login', opener, onClose
} = {}) {
    const place = document.getElementById(host);
    const current = place.querySelector('dialog');

    opener ??= current?.opener || document.activeElement;

    current?.remove();

    const dialog = document.createElement('dialog');

    dialog.opener = opener;
    dialog.className = className;
    dialog.tabIndex = -1;
    dialog.setAttribute('aria-label', label);
    dialog.innerHTML = html;

    // Close on a click outside, but not when a text selection ends out there.
    let pressedOutside = false;

    dialog.addEventListener('mousedown', event => {
        pressedOutside = event.target === dialog;
    });

    dialog.addEventListener('click', event => {
        if (pressedOutside && event.target === dialog) dialog.close();
    });

    dialog.addEventListener('close', () => {
        onClose?.();
        dialog.remove();

        const target = opener?.isConnected && opener !== document.body
            ? opener
            : focusPlace();

        target.focus({ preventScroll: true });
    });

    place.append(dialog);
    dialog.showModal();

    return dialog;
}

function closeDialog() {
    document.querySelector('#login dialog')?.close();
}

// Somewhere safe for the focus when the control that had it is gone.
function focusPlace() {
    return document.querySelector('dialog[open]') ||
        document.getElementById('main');
}

async function confirmDialog({ title, text, stay, go, onGo }) {
    const html = await templateBuilder.render(
        'confirm-dialog', { title, text, stay, go }
    );

    const dialog = openDialog(html, { label: title });

    dialog.querySelector('[data-go]').addEventListener('click', () => {
        dialog.close();
        onGo();
    });
}

/* Unsaved profile changes */

// The router asks before moving to another page, and signing out asks too.
function canLeavePage(goThere) {
    if (!profileService.hasUnsavedChanges()) return true;

    confirmDialog({
        title: "Leave without saving?",
        text: "Your profile changes haven’t been saved yet.",
        stay: "Keep editing",
        go: "Leave",
        onGo: () => {
            profileService.forgetChanges();
            goThere();
        }
    });

    return false;
}
