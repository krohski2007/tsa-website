import { createStore } from './store.js';

/** Session = verified identity only. It never implies an application or a record. */
export const sessionStore = createStore('tsa.session.v2', null);
export const getUser = () => sessionStore.get();
export const isLoggedIn = () => !!sessionStore.get();
