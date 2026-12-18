import type { BlockContent, DefinitionContent, Root, RootContent } from 'mdast';
import { TOOLS } from '../components/blog/comparison/tools';

function heading(node?: RootContent) {
  if (node?.type !== 'heading' || node.depth !== 2) return;
  const first = node.children[0];
  if (first?.type === 'text' && node.children.length === 1) return first.value;
}

// Keep the full link list in the raw Markdown twin. Only the rendered article
// replaces a trailing comparison directory with one link to the hub.
export function remarkBlog() {
  return (tree: Root) => {
    const nodes = tree.children = tree.children.filter((node, index) => {
      // A few legacy posts put a "sources" alias directly above the same heading.
      if (node.type !== 'mdxJsxFlowElement' || node.name !== 'a' || node.children.length) return true;
      const next = tree.children[index + 1];
      const id = next?.type === 'heading' && next.data?.hProperties?.id;
      return !id || !node.attributes.some(attr => attr.type === 'mdxJsxAttribute' && attr.name === 'id' && attr.value === id);
    });
    const last = nodes.at(-1);
    const wrapped = last?.type === 'mdxJsxFlowElement' && last.name === 'Section';
    const tail = wrapped ? last.children : nodes;
    const directory = tail.at(-1);
    const hasHub = heading(tail.at(-2)) === 'More comparisons'
      && (directory?.type === 'list' || directory?.type === 'paragraph');
    if (hasHub) {
      if (wrapped && tail.length === 2) nodes.pop();
      else tail.splice(-2);
    }

    // Keep deep links to the comparison table and FAQ when switching layouts.
    const hasAlias = nodes.some(node => node.type === 'mdxJsxFlowElement' && node.name === 'a'
      && node.attributes.some(attr => attr.type === 'mdxJsxAttribute' && attr.name === 'id' && attr.value === 'faq'));
    for (const node of nodes) {
      if (node.type !== 'mdxJsxFlowElement') continue;
      if (node.name === 'Faq' && !hasAlias) {
        node.attributes.push({ type: 'mdxJsxAttribute', name: 'id', value: 'faq' });
      }
      if (node.name !== 'Section') continue;
      const costs = node.children.find(child => child.type === 'mdxJsxFlowElement' && child.name === 'CostTable');
      if (costs?.type !== 'mdxJsxFlowElement' || !costs.attributes.some(attr => attr.type === 'mdxJsxAttribute' && attr.name === 'anchors')) continue;
      const table = costs.children.find(child => child.type === 'table');
      for (const row of table?.children ?? []) {
        const label = row.children[0]?.children[0];
        const name = label?.type === 'link' ? label.children[0] : label;
        if (name?.type === 'text' && TOOLS[name.value]) {
          row.data = { hProperties: { id: 'tool-' + TOOLS[name.value].id } };
        }
      }
    }

    // Older posts use plain Markdown for FAQ sections.
    const start = nodes.findIndex(node => heading(node) === 'FAQ');
    if (start !== -1) {
      let end = start + 1;
      while (end < nodes.length && !heading(nodes[end]) && nodes[end].type !== 'mdxJsxFlowElement') end++;
      const children = nodes.splice(start, end - start) as (BlockContent | DefinitionContent)[];
      for (const [index, child] of children.entries()) {
        if (child.type !== 'paragraph') continue;
        const first = child.children[0];
        if (first?.type === 'strong' && first.children[0]?.type === 'text' && first.children[0].value.endsWith('?')) {
          child.children.shift();
          children.splice(index, 0, {
            type: 'heading', depth: 3, children: first.children,
            data: { hProperties: { id: 'faq-question-' + index } },
          });
        }
      }
      nodes.splice(start, 0, { type: 'mdxJsxFlowElement', name: 'Faq', attributes: [], children });
    }

    nodes.push({
      type: 'mdxJsxFlowElement', name: 'BlogEnd', children: [],
      attributes: hasHub ? [{ type: 'mdxJsxAttribute', name: 'comparisons', value: null }] : [],
    });
  };
}
