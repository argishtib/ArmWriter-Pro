export function byId<T extends HTMLElement = HTMLElement>(id: string): T {
  const element = document.getElementById(id);
  if (!element) {
    throw new Error(`Missing element #${id}`);
  }
  return element as T;
}

export function onClick(id: string, handler: () => void): void {
  byId(id).addEventListener("click", handler);
}

/** Creates an element inside `parent`. */
export function add<K extends keyof HTMLElementTagNameMap>(
  parent: HTMLElement,
  tag: K,
  text = "",
  className = ""
): HTMLElementTagNameMap[K] {
  const element = document.createElement(tag);
  if (text) element.textContent = text;
  if (className) element.className = className;
  parent.appendChild(element);
  return element;
}

export function addButton(parent: HTMLElement, text: string, onPress: () => void, className = ""): HTMLButtonElement {
  const button = add(parent, "button", text, className);
  button.type = "button";
  button.addEventListener("click", onPress);
  return button;
}

/** Opens in the browser, not in the pane, where Word has a function for that. */
export function addLink(parent: HTMLElement, text: string, url: string): HTMLAnchorElement {
  const link = add(parent, "a", text);
  link.href = url;
  link.target = "_blank";
  link.rel = "noopener noreferrer";
  link.addEventListener("click", (event) => {
    if (Office.context.requirements.isSetSupported("OpenBrowserWindowApi", "1.1")) {
      event.preventDefault();
      Office.context.ui.openBrowserWindow(url);
    }
  });
  return link;
}
