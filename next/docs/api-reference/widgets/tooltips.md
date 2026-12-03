# Widget Tooltips

![from v9.4](https://img.shields.io/badge/from-v9.4-green.svg?style=flat-square)

Built-in button widgets ship with styled tooltips that appear on hover and keyboard focus. These replace the slow native browser title tooltips with themed, customizable alternatives.

## Customizing Built-in Tooltips[​](#customizing-built-in-tooltips "Direct link to Customizing Built-in Tooltips")

### `label` vs `tooltip`[​](#label-vs-tooltip "Direct link to label-vs-tooltip")

The `label` prop sets the button's accessible name (`aria-label`) and is always a plain string. By default, the tooltip displays the label text. The `tooltip` prop overrides only the visual tooltip — use it for rich HTML content, a different display string, or `false` to hide the tooltip while preserving accessibility.

### Overriding tooltip text[​](#overriding-tooltip-text "Direct link to Overriding tooltip text")

Each button widget accepts a tooltip prop that overrides the default label:

```
new ZoomWidget({ zoomInTooltip: 'Zoom In (Ctrl+Plus)' })

new FullscreenWidget({ enterTooltip: 'Go Fullscreen (F)' })
```

### Overriding with custom HTML[​](#overriding-with-custom-html "Direct link to Overriding with custom HTML")

For rich content (e.g. keyboard shortcut badges), pass an `HTMLElement`:

```
const tip = document.createElement('span');

tip.innerHTML = 'Zoom In <kbd>⌘+</kbd>';

new ZoomWidget({ zoomInTooltip: tip })
```

### Mounting content[​](#mounting-content "Direct link to Mounting content")

Experimental. Tooltip props also accept a function. It is called with the tooltip's container each time the tooltip shows, and may return a cleanup function, which runs when the tooltip hides, the content changes or the widget is removed. Frameworks render their own content this way:

```
new ZoomWidget({

  zoomInTooltip: container => {

    container.textContent = 'Zoom In';

    return () => container.replaceChildren();

  }

})
```

The type of this content is `_WidgetContent` from `@deck.gl/core`.

### Disabling tooltips[​](#disabling-tooltips "Direct link to Disabling tooltips")

Pass `false` to suppress the tooltip for a specific button:

```
new ZoomWidget({ zoomInTooltip: false })

new CompassWidget({ tooltip: false })
```

### Styling tooltips[​](#styling-tooltips "Direct link to Styling tooltips")

Tooltip appearance inherits the widget theme via CSS variables. You can customize them globally or per-widget:

```
.deck-widget {

  --tooltip-max-width: 300px;

  --tooltip-z-index: 2000;

}
```

| Name                  | Type                                                                    | Default |
| --------------------- | ----------------------------------------------------------------------- | ------- |
| `--tooltip-max-width` | [Dimension](https://developer.mozilla.org/en-US/docs/Web/CSS/dimension) | `240px` |
| `--tooltip-z-index`   | Number                                                                  | `1000`  |

Tooltips also inherit the following [menu variables](https://deck.gl/next/docs/api-reference/widgets/styling.md#menu): `--menu-background`, `--menu-shadow`, `--menu-backdrop-filter`, `--menu-text`.

## Accessibility[​](#accessibility "Direct link to Accessibility")

Built-in widget tooltips follow these accessibility practices:

* Buttons use `aria-label` for screen reader announcements
* Tooltip elements have `role="tooltip"`
* Tooltips appear on keyboard focus
* Pressing `Escape` dismisses the tooltip

Custom widget authors should follow the same patterns when building custom tooltips. See [WAI-ARIA: Tooltip Pattern](https://www.w3.org/WAI/ARIA/apg/patterns/tooltip/) for guidance.

## Writing Tooltips in Custom Widgets[​](#writing-tooltips-in-custom-widgets "Direct link to Writing Tooltips in Custom Widgets")

### Using Preact (with \_Tooltip component)[​](#using-preact-with-_tooltip-component "Direct link to Using Preact (with _Tooltip component)")

If your custom widget uses Preact for rendering, import the `_Tooltip` component:

```
import {_Tooltip as Tooltip} from '@deck.gl/widgets';

import {render} from 'preact';



class MyWidget extends Widget {

  className = 'my-widget';

  placement = 'top-left';



  onRenderHTML(rootElement) {

    render(

      <Tooltip content="My tooltip text">

        <button onClick={...}>Do thing</button>

      </Tooltip>,

      rootElement

    );

  }

}
```

#### TooltipProps[​](#tooltipprops "Direct link to TooltipProps")

| Prop        | Type                          | Default   | Description                                                                                                                         |
| ----------- | ----------------------------- | --------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| `content`   | `string \| ComponentChildren` | —         | Tooltip content to display                                                                                                          |
| `placement` | `Placement`                   | `'right'` | Position relative to the trigger (uses [@floating-ui/dom](https://floating-ui.com/docs/computePosition#placement) placement values) |
| `children`  | `ComponentChildren`           | —         | The trigger element                                                                                                                 |

### Without Preact (CSS class + your own logic)[​](#without-preact-css-class--your-own-logic "Direct link to Without Preact (CSS class + your own logic)")

For custom widgets using vanilla JS, React, or any other framework, implement your own show/hide behavior and apply the `.deck-widget-tooltip` CSS class to get consistent theming:

```
class MyWidget extends Widget {

  className = 'my-widget';

  placement = 'top-left';



  onRenderHTML(rootElement) {

    const btn = document.createElement('button');

    btn.textContent = 'Do thing';



    const tooltip = document.createElement('div');

    tooltip.className = 'deck-widget-tooltip';

    tooltip.textContent = 'My Action';

    tooltip.hidden = true;



    btn.addEventListener('pointerenter', () => { tooltip.hidden = false; });

    btn.addEventListener('pointerleave', () => { tooltip.hidden = true; });



    rootElement.replaceChildren(btn, tooltip);

  }

}
```

The `.deck-widget-tooltip` class provides themed background, shadow, text color, font, border-radius, and max-width — matching the rest of the widget UI. You are responsible for:

* Positioning (consider [@floating-ui/dom](https://floating-ui.com/docs/getting-started) or CSS anchor positioning)
* Show/hide behavior (pointer events, focus, keyboard dismiss)
