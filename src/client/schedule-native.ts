import { mountTimetable } from './timetable.js';
import source from '../../weekly-plan.html?raw';
import theme from './schedule-theme.css?raw';
import layout from './schedule-native.css?raw';

/** Host the same daily and weekly planner as the standalone page, using the app's storage. */
export function mountSchedule(host: HTMLElement, setMatrix: (active: boolean) => void, storage: Pick<Storage, 'getItem' | 'setItem'> = localStorage) {
  const parsed = new DOMParser().parseFromString(source, 'text/html');
  const engine = parsed.querySelector('script')!.textContent!;
  const styles = [parsed.querySelector('style')!.textContent, theme, layout].join('\n')
    .replaceAll(':root', ':host').replace(/(?<![-\w])body(?![-\w])/g, '.schedule-document');
  parsed.querySelector('script')!.remove();
  const root = host.shadowRoot ?? host.attachShadow({ mode: 'open' });
  root.innerHTML = `<style>${styles}</style><div class="schedule-document">${parsed.body.innerHTML}</div>`;
  const scope = {
    getElementById: root.getElementById.bind(root),
    querySelectorAll: root.querySelectorAll.bind(root),
    createElement: document.createElement.bind(document),
    body: root.querySelector('.schedule-document'),
  };
  const start = new Function('document', 'localStorage', 'remote', 'setMatrix', 'openTimetable', 'return ' + engine.trim());
  const dispose = start(scope, storage, storage !== localStorage, setMatrix, mountTimetable.bind(null, root)) as () => void;
  return () => {
    dispose();
    root.replaceChildren();
  };
}
