// Type fixture: rainbow() and ThemeManager.applyTheme() are typed by call shape and key.
import termstyle, {
  rainbow,
  ThemeManager,
  type GradientOptions,
  type ThemedFormatters
} from '@oxog/termstyle';

type Equal<A, B> =
  (<T>() => T extends A ? 1 : 2) extends <T>() => T extends B ? 1 : 2 ? true : false;
const assertType = <T extends true>(): T => true as T;

const length: number = termstyle.rainbow('x').length;
const paint: (text: string, options?: GradientOptions) => string = rainbow();
assertType<Equal<ReturnType<typeof paint>, string>>();

const colors = new ThemeManager().applyTheme();
const primary: string = colors.primary('x');
assertType<Equal<ReturnType<typeof colors.primary>, string>>();
const brand: ThemedFormatters<'brand'> = new ThemeManager().applyTheme<'brand'>();
const record: Record<string, (...args: any[]) => any> = colors;

export { length, primary, brand, record };
