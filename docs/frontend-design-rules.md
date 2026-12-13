Use the supplied design-system JSON (./frontend-design-system.json) as the governing UI/UX specification for this project.

Treat it as a set of design principles and semantic rules, not as a reference interface to reproduce.

First, understand the product's purpose, target users, primary workflows, information architecture, and functional requirements.

Then translate the design principles into a visual system and component architecture appropriate to this specific product.

Requirements:

1. Preserve the design philosophy, including visual clarity, purposeful hierarchy, consistency, and restrained complexity.
2. Define concrete design tokens for colors, typography, spacing, borders, radii, and component states.
3. Select layouts and components according to the product's actual needs.
4. Do not introduce product-specific layouts or components merely because they exist in the design reference.
5. Do not copy the appearance, page structure, or component arrangement of any reference application.
6. Maintain consistent component behavior across the application.
7. Include responsive layouts, accessibility, loading states, empty states, and error handling.
8. Avoid unnecessary gradients, shadows, decorative cards, animations, and visual effects.
9. Do not sacrifice usability or information density merely to achieve a minimalist appearance.
10. Document any adaptations that are necessary because of the product's unique requirements.

Before implementation, establish the final design tokens and explain how the design principles will translate into this product.

During implementation, reuse the established tokens and components instead of inventing new styles independently for each page.

The final result should express a coherent design identity of its own while following the supplied design principles.