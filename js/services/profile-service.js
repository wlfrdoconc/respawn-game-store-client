let profileService;

class ProfileService {

    fields = [
        "firstName",
        "lastName",
        "phone",
        "email",
        "address",
        "city",
        "state",
        "zip"
    ];

    async loadProfile(returnToCheckout = false) {
        if (!userService.isLoggedIn()) {
            showLoginForm();
            return;
        }

        const main = document.getElementById('main');
        const session = cartService.sessionVersion;

        main.innerHTML = `
            <div id="profile-page-root">
                Loading profile...
            </div>
        `;

        const root = document.getElementById('profile-page-root');

        root.dataset.returnToCheckout = String(returnToCheckout);

        try {
            const [response, template] = await Promise.all([
                axios.get(`${config.baseUrl}/profile`, {
                    headers: userService.getHeaders()
                }),
                axios.get('templates/profile.html')
            ]);

            if (!root.isConnected ||
                session !== cartService.sessionVersion) return;

            const emptyFields = Object.fromEntries(
                this.fields.map(field => [field, ""])
            );

            root.innerHTML = Mustache.render(
                template.data,
                emptyFields
            );

            this.fields.forEach(field => {
                document.getElementById(field).value =
                    response.data[field] ?? "";
            });
        }
        catch (error) {
            if (!root.isConnected ||
                session !== cartService.sessionVersion) return;

            root.textContent = "Unable to load profile.";
            console.error(error);
        }
    }

    async updateProfile(profile) {
        if (!userService.isLoggedIn()) {
            showLoginForm();
            return;
        }

        const root = document.getElementById('profile-page-root');

        if (!root || root.dataset.saving === "true") return;

        const status = document.getElementById('profile-status');
        const button = document.getElementById('save-profile-button');

        const session = cartService.sessionVersion;

        const returnToCheckout =
            root.dataset.returnToCheckout === "true";

        root.dataset.saving = "true";

        button.disabled = true;
        button.textContent = "Saving...";
        status.textContent = "";

        try {
            await axios.put(
                `${config.baseUrl}/profile`,
                profile,
                { headers: userService.getHeaders() }
            );

            if (!root.isConnected ||
                session !== cartService.sessionVersion) return;

            status.className = "text-success";
            status.textContent = "Your profile has been updated.";

            if (returnToCheckout) {
                showCheckout();
            }
        }
        catch (error) {
            if (!root.isConnected ||
                session !== cartService.sessionVersion) return;

            if ([401, 403].includes(error.response?.status)) {
                userService.logout();
                showLoginForm();
                return;
            }

            status.className = "text-danger";
            status.textContent =
                "Unable to save profile. Please try again.";
        }
        finally {
            root.dataset.saving = "false";

            if (button.isConnected) {
                button.disabled = false;
                button.textContent = "Save changes";
            }
        }
    }
}

document.addEventListener('DOMContentLoaded', () => {
    profileService = new ProfileService();
});