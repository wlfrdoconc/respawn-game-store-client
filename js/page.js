// Helpers every page uses: starting a page, Dot's messages, dialogs and the
// unsaved changes check.

// Swaps in a fresh page. After an await, check root.isConnected before drawing,
// so a slow answer never lands on top of a page the shopper has moved on to.
function startPage(id) {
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

    (target || document.getElementById('main'))
        .focus({ preventScroll: true });
}

/* Dot's messages. Actions are written here in the code, never from user input. */

async function showDotMessage(root, message) {
    const html = await templateBuilder.render('dot-message', {
        level: 2, heading: "", role: "", didYouMean: "", actions: [], ...message
    });

    if (root.isConnected) root.innerHTML = html;
}

function showStoreOffline(root, retry, heading = "") {
    root.classList.add('page');

    return showDotMessage(root, {
        image: "dot-sleep.webp",
        alt: "Dot asleep next to an unplugged cable",
        role: "alert",
        heading,
        title: "The store isn’t answering.",
        text: "It’s us, not you. Your cart is safe. Give it a moment, then try again.",
        actions: [{ label: "Try again", action: retry }]
    });
}

function isSignedOutError(error) {
    return [401, 403].includes(error.response?.status);
}

/* Dialogs. The browser's own dialog handles Escape, focus and the page behind. */

let dialogOpener = null;

function openDialog(html, { label, wide = false, onClose } = {}) {
    const current = document.querySelector('#login dialog');

    // One dialog replacing another still goes back to where the first began.
    if (current) current.remove();
    else dialogOpener = document.activeElement;

    const dialog = document.createElement('dialog');

    dialog.className = wide ? "dialog dialog--wide" : "dialog";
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
        dialog.remove();
        onClose?.();

        const target = dialogOpener?.isConnected &&
            dialogOpener !== document.body
            ? dialogOpener
            : document.getElementById('main');

        target.focus({ preventScroll: true });
    });

    document.getElementById('login').append(dialog);
    dialog.showModal();

    return dialog;
}

function closeDialog() {
    document.querySelector('#login dialog')?.close();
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

// Start every page with: if (!canLeavePage(() => thisPage())) return;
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
