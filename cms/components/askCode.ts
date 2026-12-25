"use client";

/** Lets any admin component ask for the authenticator code (the dialog lives in AdminShell). */
let ask: (() => Promise<boolean>) | null = null;
export const provideAsk = (fn: (() => Promise<boolean>) | null) => {
  ask = fn;
};
export const askForCode = (): Promise<boolean> => (ask ? ask() : Promise.resolve(false));
