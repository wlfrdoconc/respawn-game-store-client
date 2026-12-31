// The page about the store and who made it. All of its words are in the template.

async function drawAbout() {
    const root = startPage('about-page', "About");

    root.className = 'page page--narrow';

    try {
        const html = await templateBuilder.render('about', {});

        if (!root.isConnected) return;

        root.innerHTML = html;
        pageReady();
    }
    catch (error) {
        console.error(error);
        await showStoreOffline(root);
    }
}
