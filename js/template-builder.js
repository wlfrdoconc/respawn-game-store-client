let templateBuilder = {};

class TemplateBuilder
{
    templates = {};

    // Pieces any template can use: icons, plus templates that are in others.
    partials = { ...ICONS };

    // Each template is only downloaded once.
    load(templateName)
    {
        this.templates[templateName] ??= axios
            .get(`templates/${templateName}.html`)
            .then(response => {
                this.partials[templateName] = response.data;
                return response.data;
            })
            .catch(error => {
                delete this.templates[templateName];
                throw error;
            });

        return this.templates[templateName];
    }

    // Returns the HTML. Name any templates it includes with {{> name}}.
    async render(templateName, value, includes = [])
    {
        const [template] = await Promise.all(
            [templateName, ...includes].map(name => this.load(name))
        );

        return Mustache.render(template, value, this.partials);
    }

    async build(templateName, value, target, callback)
    {
        try
        {
            const html = await this.render(templateName, value);
            document.getElementById(target).innerHTML = html;

            if(callback) callback();
        }
        catch(e)
        {
            console.error(e);
        }
    }

    clear(target)
    {
        document.getElementById(target).innerHTML = "";
    }
}

document.addEventListener('DOMContentLoaded', () => {
    templateBuilder = new TemplateBuilder();
});
