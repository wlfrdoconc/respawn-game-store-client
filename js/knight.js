// The knight on the homepage. He's cut into layers, so parts of him can move.
// He breathes and blinks, and every few seconds does one of his moves. Only
// transform, opacity and clip-path change, so nothing else on the page shifts.

let knight = null;

const KNIGHT_MOVES = {

    // Throws the sword, watches it turn and catches it.
    spin: ({ sword, head, faces }) => [
        sword.animate([
            { transform: 'none', easing: 'ease-out' },
            { transform: 'translate(0, 2%) rotate(9deg)', offset: .14, easing: 'cubic-bezier(.2, .7, .5, 1)' },
            { transform: 'translate(-9%, -38%) rotate(-370deg)', offset: .5, easing: 'cubic-bezier(.5, 0, .8, .4)' },
            { transform: 'translate(0, 2%) rotate(-726deg)', offset: .84, easing: 'ease-out' },
            { transform: 'rotate(-720deg)' }
        ], 1900),
        head.animate([
            { transform: 'none' },
            { transform: 'rotate(-7deg)', offset: .45 },
            { transform: 'rotate(3deg)', offset: .85 },
            { transform: 'none' }
        ], { duration: 1900, easing: 'ease-in-out' }),
        show(faces.happy, 1100, 1700)
    ],

    // Swaps the hammer for the handheld floating beside him.
    play: ({ hammer, handheld, floating, arm, head, faces }) => [
        hammer.animate([
            { transform: 'none', opacity: 1 },
            { transform: 'scale(.2) rotate(60deg)', opacity: 0, offset: .06 },
            { transform: 'scale(.2) rotate(-60deg)', opacity: 0, offset: .94 },
            { transform: 'none', opacity: 1 }
        ], 5600),
        handheld.animate([
            { transform: 'scale(.2)', opacity: 0, offset: .04 },
            { transform: 'scale(1.1)', opacity: 1, offset: .09 },
            { transform: 'none', opacity: 1, offset: .12 },
            { transform: 'none', opacity: 1, offset: .9 },
            { transform: 'scale(.2)', opacity: 0, offset: .95 }
        ], 5600),
        floating.animate([
            { opacity: 1 }, { opacity: 0, offset: .05 },
            { opacity: 0, offset: .93 }, { opacity: 1 }
        ], 5600),
        arm.animate([
            { transform: 'none' },
            { transform: 'rotate(-4deg)' },
            { transform: 'rotate(2deg)' },
            { transform: 'rotate(-3deg)' },
            { transform: 'none' }
        ], { duration: 560, delay: 700, iterations: 7, easing: 'ease-in-out' }),
        head.animate([
            { transform: 'none' },
            { transform: 'translateY(1%) rotate(7deg)', offset: .13 },
            { transform: 'translateY(1.6%) rotate(5deg)', offset: .4 },
            { transform: 'translateY(1%) rotate(8deg)', offset: .7 },
            { transform: 'none' }
        ], { duration: 5600, easing: 'ease-in-out' }),
        show(faces.happy, 1500, 4000)
    ],

    // Nods off, then wakes with a jump.
    doze: ({ all, head, arm, faces, zs }) => [
        head.animate([
            { transform: 'none' },
            { transform: 'translateY(1.4%) rotate(9deg)', offset: .3 },
            { transform: 'translateY(.8%) rotate(7deg)', offset: .5 },
            { transform: 'translateY(1.8%) rotate(11deg)', offset: .79 },
            { transform: 'translateY(-1.5%) rotate(-7deg)', offset: .82 },
            { transform: 'rotate(4deg)', offset: .87 },
            { transform: 'rotate(-3deg)', offset: .92 },
            { transform: 'none' }
        ], { duration: 6200, easing: 'ease-in-out' }),
        arm.animate([
            { transform: 'none' },
            { transform: 'translateY(2%) rotate(13deg)', offset: .35 },
            { transform: 'translateY(2.4%) rotate(15deg)', offset: .79 },
            { transform: 'translateY(-2%) rotate(-12deg)', offset: .82 },
            { transform: 'none', offset: .9 },
            { transform: 'none' }
        ], { duration: 6200, easing: 'ease-in-out' }),
        all.animate([
            { transform: 'none', offset: 0 },
            { transform: 'none', offset: .79 },
            { transform: 'translateY(-4%)', offset: .82 },
            { transform: 'none', offset: .87 },
            { transform: 'none', offset: 1 }
        ], 6200),
        show(faces.sleep, 700, 4200),
        show(faces.shock, 4900, 800),
        ...zs.map((z, index) => z.animate([
            { transform: 'translate(0, 0) scale(.5)', opacity: 0 },
            { transform: 'translate(60%, -90%) scale(.9)', opacity: 1, offset: .3 },
            { transform: 'translate(170%, -270%) scale(1.3)', opacity: 0 }
        ], { duration: 1700, delay: 1300 + index * 850, easing: 'ease-out' }))
    ],

    // Breaks up, disappears, and respawns from the ground.
    glitch: ({ all, beam, faces }) => [
        all.animate([
            ...[
                { transform: 'none', clipPath: 'inset(0 0 0 0)', opacity: 1 },
                { transform: 'translateX(3%)', clipPath: 'inset(0 0 62% 0)', opacity: 1 },
                { transform: 'translateX(-4%)', clipPath: 'inset(35% 0 20% 0)', opacity: .8 },
                { transform: 'none', clipPath: 'inset(0 0 0 0)', opacity: 1 },
                { transform: 'translateX(5%) skewX(6deg)', clipPath: 'inset(58% 0 8% 0)', opacity: .9 },
                { transform: 'translateX(-3%)', clipPath: 'inset(10% 0 70% 0)', opacity: .7 },
                { transform: 'none', clipPath: 'inset(48% 0 48% 0)', opacity: 1 }
            ].map((frame, index) => ({
                ...frame, offset: index * .05, easing: 'steps(1, end)'
            })),
            { transform: 'none', clipPath: 'inset(100% 0 0 0)', opacity: 0, offset: .35, easing: 'steps(1, end)' },
            { transform: 'none', clipPath: 'inset(100% 0 0 0)', opacity: 1, offset: .6, easing: 'ease-in-out' },
            { transform: 'none', clipPath: 'inset(0 0 0 0)', opacity: 1 }
        ], 2100),
        beam.animate([
            { transform: 'scaleX(.1)', opacity: 0 },
            { transform: 'scaleX(1)', opacity: .85, offset: .25 },
            { transform: 'scaleX(1)', opacity: .7, offset: .7 },
            { transform: 'scaleX(.1)', opacity: 0 }
        ], { duration: 1400, delay: 850, easing: 'ease-in-out' }),
        show(faces.happy, 2050, 1000)
    ],

    // Only when someone points at him or clicks him.
    wave: ({ arm, head, faces }) => [
        arm.animate([
            { transform: 'none' },
            { transform: 'translateY(-3%) rotate(-15deg)', offset: .14 },
            { transform: 'translateY(-3%) rotate(11deg)', offset: .3 },
            { transform: 'translateY(-3%) rotate(-15deg)', offset: .46 },
            { transform: 'translateY(-3%) rotate(11deg)', offset: .62 },
            { transform: 'translateY(-3%) rotate(-12deg)', offset: .78 },
            { transform: 'none' }
        ], { duration: 1700, easing: 'ease-in-out' }),
        head.animate([
            { transform: 'none' },
            { transform: 'rotate(-5deg)', offset: .3 },
            { transform: 'rotate(4deg)', offset: .65 },
            { transform: 'none' }
        ], { duration: 1700, easing: 'ease-in-out' }),
        show(faces.happy, 120, 1500)
    ]
};

// Faces are drawn on top of his usual one, so showing one is enough.
function show(face, delay, duration) {
    return face.animate([{ opacity: 1 }, { opacity: 1 }], { delay, duration });
}

function wait(from, to) {
    return new Promise(done => setTimeout(done, from + Math.random() * (to - from)));
}

function startKnight(place) {
    stopKnight();

    if (!place || animationsAreOff()) return;

    const part = name => place.querySelector(`[data-knight="${name}"]`);

    const parts = {
        all: part('all'), head: part('head'), arm: part('arm'),
        sword: part('sword'), hammer: part('hammer'),
        handheld: part('handheld'), beam: part('beam'),
        zs: [...place.querySelectorAll('[data-knight="z"]')],
        floating: document.querySelector('.hero-float--handheld'),
        faces: {
            blink: part('blink'), happy: part('happy'),
            sleep: part('sleep'), shock: part('shock')
        }
    };

    knight = { place, parts, current: [], move: null, onScreen: true, lastWave: 0 };

    knight.breath = part('chest').animate(
        [{ transform: 'none' }, { transform: 'scale(1.006, 1.014)' }, { transform: 'none' }],
        { duration: 3600, iterations: Infinity, easing: 'ease-in-out' }
    );

    knight.watcher = new IntersectionObserver(([entry]) => {
        if (knight?.place === place) knight.onScreen = entry.isIntersecting;
    });
    knight.watcher.observe(place);

    // Touch has no hover, so there a tap is what makes him wave.
    place.onpointerenter = event => {
        if (event.pointerType === 'mouse' && !knight?.move) waveKnight();
    };
    place.onclick = waveKnight;

    keepBlinking(knight);
    keepMoving(knight);
}

function stopKnight() {
    if (!knight) return;

    const { place, breath, watcher, current } = knight;

    knight = null;
    place.onpointerenter = place.onclick = null;
    watcher.disconnect();
    [breath, ...current].forEach(animation => animation.cancel());
}

// Runs one move to the end. A new one takes over from whatever he was doing.
async function moveKnight(name) {
    const self = knight;

    if (!self) return;

    self.current.forEach(animation => animation.cancel());

    const animations = KNIGHT_MOVES[name](self.parts);

    self.current = animations;
    self.move = name;

    // Being interrupted is normal, so it isn't an error.
    await Promise.allSettled(animations.map(animation => animation.finished));

    if (self.current === animations) {
        self.current = [];
        self.move = null;
    }
}

function waveKnight() {
    if (!knight || Date.now() - knight.lastWave < 2500) return;

    knight.lastWave = Date.now();
    moveKnight('wave');
}

// True while this is still the knight on the page.
function isCurrentKnight(self) {
    if (knight === self && !self.place.isConnected) stopKnight();

    return knight === self;
}

async function keepBlinking(self) {
    while (isCurrentKnight(self)) {
        await wait(2200, 5200);

        if (knight === self && !self.move) show(self.parts.faces.blink, 0, 130);
    }
}

// Goes through the moves in a random order, all of them before any repeats.
async function keepMoving(self) {
    let left = [];

    while (isCurrentKnight(self)) {
        await wait(3500, 7000);

        if (!isCurrentKnight(self)) return;
        if (self.move || !self.onScreen || document.hidden) continue;

        if (!left.length) {
            left = ['spin', 'play', 'doze', 'glitch']
                .map(name => ({ name, order: Math.random() }))
                .sort((a, b) => a.order - b.order)
                .map(({ name }) => name);

            // Don't end one round and start the next with the same move.
            if (left[0] === self.last) left.push(left.shift());
        }

        self.last = left.shift();
        await moveKnight(self.last);
    }
}
