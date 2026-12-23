import { create } from "zustand";

/** The short message over the page, shown by `NoticeHost`. A new one replaces the last. */
export const useNotice = create<{ message: string | null }>(() => ({ message: null }));

export const showNotice = (message: string) => useNotice.setState({ message });
export const closeNotice = () => useNotice.setState({ message: null });
