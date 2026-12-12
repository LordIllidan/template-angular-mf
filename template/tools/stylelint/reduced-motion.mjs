// Local stylelint rule: motion must respect the user's "reduce motion" setting (WCAG 2.3.3).
// Animations/transitions are allowed only inside @media (prefers-reduced-motion: no-preference).
import stylelint from 'stylelint';

const {
  createPlugin,
  utils: { report, ruleMessages, validateOptions },
} = stylelint;

const ruleName = 'local/motion-respects-reduced-motion';
const messages = ruleMessages(ruleName, {
  rejected: (prop) =>
    `"${prop}" outside @media (prefers-reduced-motion: no-preference). Wrap the motion in that ` +
    'media query so users who disable animations are not affected (WCAG 2.3.3).',
});
const MOTION = /^(animation|animation-name|transition|transition-property)$/i;
const NO_MOTION = /^(none|0s?|initial|unset)$/i;
const GUARD = /prefers-reduced-motion\s*:\s*no-preference/i;

/** @param {{ parent?: any } | undefined} node */
function guarded(node) {
  for (let n = node?.parent; n; n = n.parent) {
    if (n.type === 'atrule' && n.name === 'media' && GUARD.test(n.params)) return true;
  }
  return false;
}

/** @type {import('stylelint').Rule} */
const rule = (primary) => (root, result) => {
  if (!validateOptions(result, ruleName, { actual: primary })) return;
  root.walkDecls(MOTION, (decl) => {
    if (NO_MOTION.test(decl.value.trim()) || guarded(decl)) return;
    report({
      ruleName,
      result,
      node: decl,
      message: messages.rejected(decl.prop),
      word: decl.prop,
    });
  });
};
rule.ruleName = ruleName;
rule.messages = messages;
rule.meta = { url: 'https://www.w3.org/WAI/WCAG22/Understanding/animation-from-interactions' };

export default createPlugin(ruleName, rule);
