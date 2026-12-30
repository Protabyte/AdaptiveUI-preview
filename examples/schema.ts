type Definition = { components: Record<string, Record<string, object>> };

/** A JSON Schema for a model's structured-output setting. It helps the model. `checkLayoutText` still decides. */
export const schema = ({ components }: Definition) => ({
  type: 'object', additionalProperties: false, required: ['version', 'sections'],
  properties: {
    version: { type: 'integer', enum: [1] },
    sections: { type: 'array', items: { anyOf: Object.entries(components).map(([component, bindings]) => ({
      type: 'object', additionalProperties: false, required: ['component', 'binding'],
      properties: { component: { type: 'string', enum: [component] }, binding: { type: 'string', enum: Object.keys(bindings) } },
    })) } },
  },
});
