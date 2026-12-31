// Sign in and create account. The form stays open on errors, and whatever the
// shopper was adding goes in the cart once they're in.

let waitingItem = null;

function showLoginForm(item = null) {
    return showAuthDialog('signin', item);
}

function showRegisterForm(item = null) {
    return showAuthDialog('create', item);
}

async function showAuthDialog(mode, item, username = "") {
    const create = mode === 'create';
    const expired = Boolean(userService.expiredUserId);

    const html = await templateBuilder.render('auth-dialog', {
        create,
        signin: !create,
        username,
        title: create
            ? "Create your account"
            : expired ? "Sign back in" : "Sign in",
        text: item
            ? `Then ${item.name} goes straight in your cart.`
            : expired && !create
                ? "Your cart is saved and waiting."
                : "Your cart and address will be right where you left them.",
        hasItem: Boolean(item),
        image: item ? item.img : "images/branding/poses/account.webp",
        passwordHint: create ? "new-password" : "current-password",
        button: create ? "Create account" : "Sign in"
    });

    waitingItem = item;

    const dialog = openDialog(html, {
        label: "Your account",
        className: "dialog dialog--wide",
        onClose: () => { waitingItem = null; }
    });

    dialog.querySelector(username ? '#auth-password' : '#auth-username').focus();
}

function switchAuthMode(mode) {
    const username = document.getElementById('auth-username').value;

    showAuthDialog(mode, waitingItem, username);
}

function toggleAuthPassword(button) {
    const show = button.getAttribute('aria-pressed') !== 'true';

    button.setAttribute('aria-pressed', String(show));
    button.textContent = show ? "Hide" : "Show";

    document.querySelectorAll('[data-password]').forEach(input => {
        input.type = show ? 'text' : 'password';
    });
}

function checkCapsLock(event) {
    if (!event.getModifierState) return;

    document.getElementById('caps-lock').hidden =
        !event.getModifierState('CapsLock');
}

// errors: any of { all, username, password, again }
function showAuthErrors(errors) {
    ['all', 'username', 'password', 'again'].forEach(name => {
        const message = document.getElementById(`auth-${name}-error`);

        if (message) message.textContent = errors[name] || "";
    });

    ['username', 'password', 'again'].forEach(name => {
        document.getElementById(`auth-${name}`)
            ?.setAttribute('aria-invalid', String(Boolean(errors[name])));
    });

    if (errors.badLogin) {
        ['username', 'password'].forEach(name =>
            document.getElementById(`auth-${name}`)
                .setAttribute('aria-invalid', 'true')
        );
    }

    document.querySelector('#login [aria-invalid="true"]')?.focus();
}

async function submitAuth(form) {
    const button = form.querySelector('[type="submit"]');

    if (button.disabled) return;

    const create = form.dataset.mode === 'create';
    const username = document.getElementById('auth-username').value.trim();
    const password = document.getElementById('auth-password').value;
    const again = document.getElementById('auth-again')?.value;

    const errors = {};

    if (!username) errors.username = "Enter your username.";
    if (!password) errors.password = "Enter your password.";

    if (create && password && again !== password) {
        errors.again = "These passwords don’t match.";
    }

    if (Object.keys(errors).length > 0) return showAuthErrors(errors);

    const label = button.textContent;

    button.disabled = true;
    button.textContent = create ? "Creating your account" : "Signing in";
    showAuthErrors({});

    let created = false;

    try {
        if (create) {
            await userService.register(username, password, again);
            created = true;
        }

        const expiredUserId = userService.expiredUserId;

        await userService.login(username, password);

        const item = waitingItem;

        if (form.isConnected) closeDialog();

        await finishSignIn(item, expiredUserId);
    }
    catch (error) {
        if (!form.isConnected) return;

        const status = error.response?.status;

        if (create && !created && status === 400) {
            showAuthErrors({
                username: "Someone already has that username. Try another."
            });
        }
        else if (created) {
            await showAuthDialog('signin', waitingItem, username);
            showAuthErrors({ all: "Your account is ready. Sign in to start." });
        }
        else if (isSignedOutError(error)) {
            showAuthErrors({
                all: "That username and password don’t match. Check both and try again.",
                badLogin: true
            });
        }
        else {
            showAuthErrors({
                all: "The store isn’t answering. Give it a moment, then try again."
            });

            console.error(error);
        }
    }
    finally {
        if (button.isConnected) {
            button.disabled = false;
            button.textContent = label;
        }
    }
}

async function finishSignIn(item, expiredUserId) {
    const isSomeoneElse = expiredUserId &&
        expiredUserId !== userService.getCurrentUser().userId;

    // Never leave one person's half-edited profile open for the next.
    if (isSomeoneElse) profileService.forgetChanges();

    const onProfile = document.getElementById('profile-page') &&
        !profileService.hasUnsavedChanges();

    await cartService.loadCart();

    // These pages were waiting for someone to sign in.
    if (onProfile || document.querySelector('#checkout-page, #orders-page')) {
        await openPage();
    }

    if (item) await cartService.addToCart(item.productId, item.quantity);
}

function signOut() {
    if (!canLeavePage(signOut)) return;

    hideToast();
    userService.logout();
}
