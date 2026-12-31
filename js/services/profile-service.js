let profileService;

const PROFILE_FIELDS = [
    { id: "firstName", label: "First name", span: 3, hint: "given-name", max: 50 },
    { id: "lastName", label: "Last name", span: 3, hint: "family-name", max: 50 },
    { id: "email", label: "Email", span: 3, hint: "email", max: 200, type: "email" },
    { id: "phone", label: "Phone", span: 3, hint: "tel", max: 20, type: "tel" },
    { id: "address", label: "Street address", span: 6, hint: "street-address", max: 100 },
    { id: "city", label: "City", span: 3, hint: "address-level2", max: 50 },
    { id: "state", label: "State", span: 1, hint: "address-level1", max: 50 },
    { id: "zip", label: "ZIP code", span: 2, hint: "postal-code", max: 20 }
];

class ProfileService {

    // What the API has, to tell whether the form has unsaved changes.
    saved = null;
    saving = false;
    returnToCheckout = false;

    async loadProfile(returnToCheckout = false) {
        const root = startPage('profile-page', "Your profile");

        root.className = 'page page--form';

        this.saved = null;
        this.saving = false;
        this.returnToCheckout = returnToCheckout;

        if (!userService.isLoggedIn()) {
            return showMessage(root, {
                level: 1,
                knight: "account",
                title: "Sign in to see your profile.",
                text: "It’s where we keep your name and address.",
                actions: [
                    { label: "Sign in", action: "showLoginForm()" },
                    { label: "Create account", action: "showRegisterForm()", outline: true }
                ]
            });
        }

        const session = cartService.sessionVersion;

        const isCurrent = () =>
            root.isConnected && session === cartService.sessionVersion;

        const timer = showLoadingSoon(
            root, '<p class="loading-text" role="status">Getting your profile…</p>'
        );

        try {
            const response = await axios.get(`${config.baseUrl}/profile`, {
                headers: userService.getHeaders()
            });

            const profile = Object.fromEntries(PROFILE_FIELDS.map(
                ({ id }) => [id, response.data?.[id] ?? ""]
            ));

            const html = await templateBuilder.render('profile', {
                returnToCheckout,
                fields: PROFILE_FIELDS.map(field => ({
                    type: "text", ...field, value: profile[field.id]
                }))
            });

            if (!isCurrent()) return;

            root.innerHTML = html;
            this.saved = profile;
            this.check();
            pageReady();
        }
        catch (error) {
            if (!isCurrent()) return;

            if (isSignedOutError(error)) {
                userService.expireSession();
                openPage();
                return;
            }

            console.error(error);
            showStoreOffline(root);
        }
        finally {
            clearTimeout(timer);
        }
    }

    read() {
        return Object.fromEntries(PROFILE_FIELDS.map(
            ({ id }) => [id, document.getElementById(id).value]
        ));
    }

    hasUnsavedChanges() {
        if (!this.saved || !document.getElementById('profile-form')) return false;

        const profile = this.read();

        return PROFILE_FIELDS.some(({ id }) => profile[id] !== this.saved[id]);
    }

    forgetChanges() {
        this.saved = null;
    }

    // Shows problems as they're typed. Save works once there's something to save.
    check() {
        const { email, zip } = this.read();

        const errors = {
            email: email.trim() && !/^\S+@\S+\.\S+$/.test(email.trim())
                ? "That email doesn’t look right." : "",
            zip: zip.trim() && !/^\d{5}(-\d{4})?$/.test(zip.trim())
                ? "Use 5 digits, like 75051." : ""
        };

        Object.entries(errors).forEach(([id, message]) => {
            const error = document.getElementById(`${id}-error`);

            // Only touch it on a change, so it isn't read out on every key.
            if (error.textContent !== message) error.textContent = message;

            document.getElementById(id)
                .setAttribute('aria-invalid', String(Boolean(message)));
        });

        const valid = !errors.email && !errors.zip;

        document.getElementById('save-profile-button').disabled =
            this.saving || !valid || !this.hasUnsavedChanges();

        return valid;
    }

    edited() {
        this.setStatus("");
        this.check();
    }

    setStatus(message, bad = false) {
        const status = document.getElementById('profile-status');

        status.textContent = message;
        status.classList.toggle('is-bad', bad);
    }

    async save() {
        if (this.saving || !this.check() || !this.hasUnsavedChanges()) return;

        if (!userService.isLoggedIn()) {
            showLoginForm();
            return;
        }

        const form = document.getElementById('profile-form');
        const button = document.getElementById('save-profile-button');
        const session = cartService.sessionVersion;

        const isCurrent = () =>
            form.isConnected && session === cartService.sessionVersion;

        const typed = this.read();

        const profile = Object.fromEntries(
            Object.entries(typed).map(([id, value]) => [id, value.trim()])
        );

        this.saving = true;
        button.disabled = true;
        button.textContent = "Saving";
        this.setStatus("");

        try {
            await axios.put(
                `${config.baseUrl}/profile`,
                profile,
                { headers: userService.getHeaders() }
            );

            if (!isCurrent()) return;

            // Show what was saved, but keep anything typed in the meantime.
            PROFILE_FIELDS.forEach(({ id }) => {
                const input = document.getElementById(id);

                if (input.value === typed[id]) input.value = profile[id];
            });

            this.saved = profile;
            this.setStatus("Saved.");

            if (this.returnToCheckout && !this.hasUnsavedChanges()) {
                goTo('#/checkout');
            }
        }
        catch (error) {
            if (!isCurrent()) return;

            // The form stays as it is, ready to save after signing back in.
            if (isSignedOutError(error)) {
                userService.expireSession();
                this.setStatus("Sign back in, then save again.", true);
                return;
            }

            this.setStatus("That didn’t save. Please try again.", true);
            console.error(error);
        }
        finally {
            this.saving = false;

            if (button.isConnected) {
                button.textContent = "Save changes";
                this.check();
            }
        }
    }
}

function drawProfile(returnToCheckout) {
    return profileService.loadProfile(returnToCheckout);
}

// Closing or reloading the tab. The browser shows its own message.
window.addEventListener('beforeunload', event => {
    if (profileService?.hasUnsavedChanges()) event.preventDefault();
});

document.addEventListener('DOMContentLoaded', () => {
    profileService = new ProfileService();
});
