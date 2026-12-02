import { readFileSync } from 'node:fs';
import { Parser, Interpreter, values, utils } from '@syuilo/aiscript';
export const source = readFileSync(new URL('../main.is', import.meta.url), 'utf8');
const program = Parser.parse(source);

export async function open(options = { irqRate: 0 }, playUrl, onRender) {
  let screen;
  const env = {};
  if (playUrl) env.THIS_URL = values.STR(playUrl);
  for (const name of ['container', 'text', 'buttons', 'button', 'select', 'folder', 'mfm', 'postFormButton']) {
    env['Ui:C:' + name] = values.FN_NATIVE(([props]) => {
      if (name === 'mfm') {
        props.value.set('update', values.FN_NATIVE(([changes]) => {
          for (const [key, value] of changes.value) props.value.set(key, value);
          return values.NULL;
        }));
      }
      return props;
    });
  }
  env['Ui:render'] = values.FN_NATIVE(([ui]) => {
    screen = ui;
    onRender?.(ui);
    return values.NULL;
  });
  const vm = new Interpreter(env, options);
  await vm.exec(program);
  const invoke = (name, ...args) => vm.execFnSimple(vm.scope.get(name), args);
  return {
    vm, invoke, screen: () => screen, state: name => utils.valToJs(vm.scope.get(name)),
    async call(name, ...args) { return utils.valToJs(await invoke(name, ...args.map(utils.jsToVal))); },
  };
}
