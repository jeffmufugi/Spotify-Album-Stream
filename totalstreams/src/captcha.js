// Cloudflare's check that a person is signing in, so bots can't flood people with code emails. Most people never
// see it. It's off until VITE_TURNSTILE_KEY is set (see .env.production), and then only loads with the sign-in form.
const KEY = import.meta.env.VITE_TURNSTILE_KEY;
const SCRIPT = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
const WAIT = 60 * 1000; // Someone may have a box to tick
export const hasCaptcha = Boolean(KEY);
const failed = () => new Error("Captcha failed");

let loading;
const load = () =>
  (loading ??= new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = SCRIPT;
    script.onload = () => (window.turnstile ? resolve(window.turnstile) : script.onerror());
    script.onerror = () => {
      loading = undefined; // So the next try starts over
      script.remove();
      reject(failed());
    };
    document.head.append(script);
  }));

// Puts the check in `box`. `take` waits for its proof, which works once, and gets the next one ready.
export const addCaptcha = (box) => {
  let id;
  let proof;
  let isGone = false;
  let waiting = [];
  const settle = (how, value) => {
    waiting.forEach((one) => one[how](value));
    waiting = [];
  };
  const give = (next) => {
    proof = next;
    if (waiting.length > 0) {
      settle("resolve", next);
      renew();
    }
  };
  const renew = () => {
    proof = undefined;
    api?.reset(id);
  };
  let api;
  const start = async () => {
    const loaded = await load();
    if (isGone || api) return;
    api = loaded;
    id = api.render(box, {
      sitekey: KEY,
      theme: "light",
      appearance: "interaction-only", // Only shows when it needs a tap
      callback: give,
      "expired-callback": () => (proof = undefined), // It gets another by itself
      "error-callback": () => {
        proof = undefined;
        settle("reject", failed());
        return true;
      },
    });
  };
  start().catch(() => {}); // Asked again by `take`

  return {
    take: async () => {
      if (!api) await start();
      if (proof) {
        const ready = proof;
        renew();
        return ready;
      }
      return new Promise((resolve, reject) => {
        const timer = setTimeout(() => {
          settle("reject", failed());
          renew();
        }, WAIT);
        const done = (finish) => (value) => {
          clearTimeout(timer);
          finish(value);
        };
        waiting.push({ resolve: done(resolve), reject: done(reject) });
      });
    },
    remove: () => {
      isGone = true;
      settle("reject", failed());
      api?.remove(id);
    },
  };
};
