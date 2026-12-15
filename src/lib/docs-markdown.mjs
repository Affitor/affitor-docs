// Serialize the public MDX components for the Markdown twin and the full corpus.
// Attribute values are plain strings or JSON. Never evaluate JSX from content.
function prop(attributes, name) {
  const value = attributes.match(new RegExp(`(?:^|\\s)${name}="([^"]*)"`))?.[1];
  if (value === undefined) throw new Error(`Missing ${name} in ${attributes.slice(0, 80)}`);
  return value.replaceAll('&quot;', '"').replaceAll('&#39;', "'").replaceAll('&#10;', '\n')
    .replaceAll('&lt;', '<').replaceAll('&gt;', '>').replaceAll('&amp;', '&');
}

const labels = {
  browser: 'Browser',
  network: 'Network',
  dashboard: 'Dashboard',
  ifNotWorking: 'If it doesn’t work',
};

function verify(attributes) {
  const groups = [...attributes.matchAll(/(\w+)=\{(\[(?:"(?:\\.|[^"\\])*"|[^\]"])*\])\}/g)];
  if (!groups.length) throw new Error('VerifySuccess needs at least one list of checks');
  return groups.map(([, key, list]) => {
    if (!Object.hasOwn(labels, key)) throw new Error(`Unknown verification group: ${key}`);
    return JSON.parse(list).join('\n\n');
  }).join('\n\n');
}

function prose(text, media) {
  let step = 0;
  return text
    .replace(/<\/?(?:HomeMarkdown|ParamList|CodeGroup|Flow)>|<(?:ExploreGrid|WorkflowTable)\s*\/>/g, '')
    .replace(/<span\s+id="[^"]+"\s*\/>/g, '')
    .replace(/<FlowStep>([\s\S]*?)<\/FlowStep>/g, (_, body) => `${++step}. ${body.trim()}\n`)
    .replace(/<PageMeta\s+items=\{(\[[\s\S]*?\])\}\s*\/>/g, (_, items) =>
      JSON.parse(items).map(({ label, value }) => `- **${label}** ${value}`).join('\n'))
    .replace(/<ParamField\s+([^>]+)>([\s\S]*?)<\/ParamField>/g, (_, attrs, body) => {
      const requirement = /\brequired\b/.test(attrs) ? 'required' :
        /\brequirement=/.test(attrs) ? prop(attrs, 'requirement') : 'optional';
      return `**\`${prop(attrs, 'name')}\`** (${prop(attrs, 'type')}, ${requirement})\n\n${body.trim()}`;
    })
    .replace(/<VerifySuccess\s+([\s\S]*?)\s*\/>/g, (_, attrs) => verify(attrs))
    .replace(/<NextStep\s+([^>]+)\/>/g, (_, attrs) =>
      `[${prop(attrs, 'title')}](${prop(attrs, 'href')})`)
    .replace(/<StepMedia\s+([^>]+)\/>/g, (_, attrs) =>
      `![${prop(attrs, 'alt')}](${media[prop(attrs, 'name')].desktop.src})`)
    .replace(/<AgentPrompt\s+([^>]+)\/>/g, (_, attrs) =>
      `\`\`\`text\n${prop(attrs, 'prompt')}\n\`\`\``)
    .replace(/^(#{1,6} .*?)[ \t]*\[#[\w-]+\][ \t]*$/gm, '$1')
    .replace(/^[ \t]+$/gm, '')
    .replace(/\n{3,}/g, '\n\n');
}

export function docsMarkdown(raw, media) {
  // Keep example code byte-for-byte, including angle brackets and blank lines.
  return raw.split(/(^```[^\n]*\n[\s\S]*?^```[ \t]*$)/gm)
    .map((part, i) => i % 2 ? part : prose(part, media)).join('').trim();
}
