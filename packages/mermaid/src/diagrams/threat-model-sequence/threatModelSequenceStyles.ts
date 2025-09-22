const getStyles = (options: any) =>
  `
    .threat-model-sequence {
      font-family: ${options.fontFamily || 'Arial'};
      fill: ${options.primaryTextColor || '#333'};
    }
    .threat-model-sequence-info {
      font-family: ${options.fontFamily || 'Arial'};
      fill: ${options.secondaryColor || '#666'};
    }
  `;

export default getStyles;