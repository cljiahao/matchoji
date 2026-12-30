# components

## Purpose

`CourseCard` (level, lesson count and length), `CourseLessonList` (the outline, ticking finished
lessons and counting them for a signed-in learner), `LessonCompleteButton` ("Mark lesson as done" /
"Lesson done"), `RecipeCard` (the Learn tab's tiles: category, title, summary and brew numbers),
`BrewFacts` / `brewFacts` (a recipe's tea, water, temperature, milk and time as a tile row)
and `LogRecipeButton` (the tasting dialog pre-filled with a recipe's prep; signed-out visitors
are asked to sign in, as with every log button). The lesson list's completed tick is an `img` named "Done" on a `brand-foreground` fill.

The lesson-complete and log-recipe buttons keep a 44px minimum height at every width. `BrewFacts` labels are muted sentence case, not uppercase.

`CourseCard` uses the neutral `muted` tile; the brand green is kept for the level label.

## Contents

- `brew-facts.tsx`
- `course-card.tsx`
- `course-components.test.tsx`
- `course-lesson-list.tsx`
- `index.ts`
- `lesson-complete-button.tsx`
- `log-recipe-button.tsx`
- `recipe-card.tsx`

## Parent

[learn](../README.md)
