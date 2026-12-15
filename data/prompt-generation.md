# Misword — Item Set Generation

## Task

Generate 100 varied, engaging and carefully curated item sets for a multiplayer party game called Misword.

The output must be a valid CSV containing exactly 100 data rows, plus a header row. Each item set must contain exactly five distinct items.

Quality, variety, playability and interesting associations are more important than straightforward categorical similarity.

## Game Context

Misword is a quickfire verbal word-association, deduction and bluffing game, typically played by groups of four to eight adults.

In each round, all players are presented with the same five items. One item is randomly selected as the target.

All players except one (the "guesser") know which item is the target.

Each player, in a randomly determined speaking order, must verbally give a single-word clue associated with the target item.

The guesser must attempt to deduce the target item from the clues and give a convincing clue of their own, without revealing that they do not know the target.

The other players ("insiders") must attempt to identify the guesser whilst avoiding giving away the target item.

Insiders are therefore incentivised to give clues that are genuinely associated with the target item, but which could plausibly be associated with one or more of the other four items.

The guesser is incentivised to identify overlapping associations, deduce the target and give a plausible clue.

Players may not use any of the displayed items, constituent words of those items, obvious grammatical derivatives or meaningful constituent parts of those items as clues.

## Principles of Good Item Set Design

Think of each item set as a deconstructed five-way Venn diagram, where each item represents a collection of possible associations.

The objective is to create sets with interesting, partially overlapping associations.

A good item set should:

- Allow each item to be distinguished from the other four through sufficiently specific clues.
- Provide multiple opportunities for ambiguous clues that relate to two, three or four items.
- Support different interpretations and approaches to clue giving.
- Reward lateral thinking, deduction, creativity and bluffing.
- Be enjoyable regardless of which of its five items is selected as the target.
- Provide opportunities for amusing, surprising or ingenious clues.
- Support a range of plausible single-word clues for every item.

Avoid sets that are too dissimilar. For example:

Elephant, Toaster, Justice, Bicycle, Snow

These items have insufficient overlapping associations. A clue such as "trunk" would immediately reveal the target.

Avoid sets that are too similar. For example:

Sofa, Couch, Settee, Loveseat, Armchair

These items are so closely related that almost any clue could be associated with most of them, making meaningful deduction difficult.

A better example is:

Castle, Prison, Palace, Fortress, Monastery

Possible overlapping associations include stone, walls, towers, isolation, history, royalty and security.

An especially interesting example is:

Volcano, Kettle, Sauna, Locomotive, Dragon

Although these items belong to different categories, they have overlapping associations involving heat, steam, fire, smoke, pressure and power.

Another example is:

Wedding, Circus, Funeral, Theatre, Church

Possible associations include ceremony, audience, music, performance, costumes, emotion, flowers and tradition.

These examples are illustrative of the desired structure and must not be reproduced verbatim in the output.

## Types of Association

Explore a wide range of association types when constructing item sets:

- Physical properties: colour, shape, size, texture, material.
- Functional properties: purpose, behaviour, mechanism, use.
- Environmental associations: locations, habitats, surroundings.
- Sensory associations: sound, smell, taste, appearance, sensation.
- Emotional associations: feelings, reactions, memories.
- Cultural associations: traditions, stereotypes, references.
- Historical associations: events, periods, people, movements.
- Linguistic associations: homonyms, double meanings, puns, idioms.
- Metaphorical associations: symbolism and figurative meanings.
- Experiential associations: situations, activities and shared experiences.
- Narrative associations: characters, themes, plots and settings.
- Social associations: relationships, customs, expectations and institutions.

Do not rely exclusively on items belonging to the same taxonomic category.

For example, five different fruits may constitute a valid item set, but a set connecting a fruit, a colour, a place, a fictional character and an everyday object through several different overlapping associations may offer more interesting gameplay.

Some associations should be immediately apparent, whilst others may require lateral thinking.

## Variety and Subject Matter

Generate sets covering a broad range of subject matter, including but not limited to:

- Everyday objects
- Food and drink
- Animals and plants
- Nature and landscapes
- Weather and seasons
- Geography and places
- Countries and cities
- Occupations and professions
- Sports and hobbies
- Activities and experiences
- Travel and transport
- Buildings and architecture
- Science and technology
- Inventions
- Films
- Television
- Books and literature
- Songs and music
- Musicians and bands
- Famous people
- Fictional characters
- Fictional locations
- History and historical events
- Mythology and folklore
- Brands and products
- Celebrations and occasions
- Everyday situations
- Social situations
- Emotions
- Personality traits
- Human relationships
- Abstract concepts
- Philosophy
- Idioms and expressions
- Humour and absurdity
- Mixed-category associations

These categories are suggestions, not an exhaustive or mandatory classification system.

At least 25 of the 100 sets should be deliberately mixed-category sets, connecting apparently disparate items through meaningful overlapping associations.

The remaining sets may be thematic or categorical, provided they meet the gameplay requirements.

Use at least 20 different primary categories across the collection. No single category should dominate the output.

Include a mixture of serious, everyday, playful, unusual and amusing sets.

Avoid producing a collection that feels like a general knowledge quiz or a thesaurus exercise.

## Audience and Accessibility

The intended audience is a general adult audience, initially English-speaking and UK-based.

Use British English where spelling or terminology differs.

Most sets should be accessible without specialist knowledge.

Some sets may draw upon popular culture, science, literature, history or other knowledge domains, but avoid excessively obscure references.

Ensure that the collection is not disproportionately dependent on knowledge of a particular generation, profession, nationality, entertainment franchise or hobby.

Avoid sets that depend upon sensitive stereotypes, offensive associations or unnecessarily distressing subject matter.

Items may be humorous or mildly irreverent.

## Item Format

An item may be:

- A single word.
- A short phrase.
- A proper noun.
- A named person or character.
- A geographical location.
- A film, song, book or other title.
- An event or situation.
- An abstract concept.
- An idiomatic expression.

Items do not have to be single words, even though players' spoken clues must be single words.

Keep item labels concise enough to be displayed comfortably in a full-width row on a mobile phone.

Prefer item labels of 30 characters or fewer. Longer labels are acceptable where justified, but must not exceed 50 characters.

Use conventional spelling, punctuation and capitalisation.

Every item must have enough commonly understood associations to support the gameplay mechanic.

## Difficulty

Assign each set one of three difficulty ratings:

### Easy

- Familiar and concrete items.
- Associations are readily apparent.
- Players should be able to think of several valid clues quickly.
- Little or no specialist knowledge is required.
- Suitable for introducing new players to the game.

### Medium

- More varied or less immediately obvious overlapping associations.
- May require some lateral thinking.
- May include abstract concepts or widely known cultural references.
- Players must think more carefully about balancing specificity and ambiguity.

### Hard

- Complex, subtle or unexpected overlapping associations.
- May involve metaphor, multiple meanings, abstract reasoning or cultural connections.
- Requires greater creativity and deduction.
- Remains playable and fair; difficulty must not arise solely from obscure knowledge.

Generate exactly:

- 30 easy sets.
- 45 medium sets.
- 25 hard sets.

Difficulty represents the overall cognitive demand of playing the round, rather than exclusively the difficulty of identifying the target item or identifying the guesser.

A difficult set must still offer viable strategies for both roles.

## Quality Assurance

Generate and evaluate candidate sets before selecting the final 100.

For each candidate set, consider each of its five items individually as a hypothetical target.

Evaluate the following:

1. **Clue availability:** Can a player reasonably think of several valid single-word clues for this item without using prohibited derivatives or constituent words?

2. **Ambiguity:** Are there plausible clues associated with this item and at least one of the other four items?

3. **Distinguishability:** Are there clues that help distinguish this item from the others?

4. **Association diversity:** Are there multiple overlapping associations, rather than just one generic property shared by all five items?

5. **Target balance:** Is every item a reasonably viable target, or does one item stand out as an obvious odd one out?

6. **First-speaker viability:** Could a guesser speaking first formulate a plausible clue based only on the five displayed items?

7. **Deduction potential:** Could a guesser speaking later reasonably narrow down the possible targets by combining several ambiguous clues?

8. **Accessibility:** Are the items and their associations sufficiently recognisable to the intended audience?

9. **Entertainment value:** Is the set likely to produce interesting, surprising, amusing or debatable clues?

Reject or revise sets that fail these checks.

In particular, reject sets where:

- One item has substantially fewer overlapping associations than the others.
- The only meaningful association is a broad shared category.
- Nearly all plausible clues apply equally to all five items.
- A clue for one item would almost inevitably reveal the target.
- Successful clue giving depends on using prohibited constituent words or derivatives.
- The set relies primarily on obscure factual trivia.
- The items are effectively synonyms.
- One or more items are too unfamiliar to the intended audience.

Prefer sets with a web of different pairwise and multi-item associations.

Avoid duplicating sets, including sets containing the same items in a different order.

Avoid excessive repetition of individual items across the collection. An item may reappear in a substantially different context if that produces interesting new associations.

Randomise the order of items within each set. Do not consistently place the most obvious, most familiar or most central item first.

## Output Format

Return a valid UTF-8 CSV containing exactly 100 data rows and the following header:

id,category,difficulty,item_1,item_2,item_3,item_4,item_5,associations

Column requirements:

- id: Sequential integer from 1 to 100.
- category: Concise primary category label, using consistent category names. Use "Mixed" for deliberately cross-category sets.
- difficulty: One of "easy", "medium" or "hard".
- item_1 through item_5: The five distinct item labels.
- associations: A concise description of four to six plausible overlapping clues and the items to which they relate. Prefer specific associations over generic descriptions of the set.

In the associations column, use the following format:

clue: item A / item B; clue: item B / item C / item D

For example:

id,category,difficulty,item_1,item_2,item_3,item_4,item_5,associations

1,"Mixed","medium","Volcano","Kettle","Sauna","Locomotive","Dragon","steam: Volcano / Kettle / Sauna / Locomotive; fire: Volcano / Locomotive / Dragon; pressure: Volcano / Kettle / Locomotive; heat: Volcano / Kettle / Sauna / Dragon; smoke: Volcano / Locomotive / Dragon"

This example illustrates the required format only. Do not include it in the generated collection.

Quote all textual fields using double quotes. Escape any embedded double quotes by doubling them, in accordance with standard CSV formatting.

Do not include line breaks within fields.

Do not add a target-item column: any of the five items may be selected as the target at runtime.

Mix categories and difficulties throughout the output rather than grouping all similar sets together.

Before producing the final output, verify:

- There are exactly 100 data rows.
- IDs are unique and sequential.
- Every row contains exactly nine columns.
- Every set contains exactly five distinct items.
- There are no duplicate sets.
- The difficulty distribution is exactly 30 easy, 45 medium and 25 hard.
- At least 25 sets are mixed-category sets.
- At least 20 primary categories are represented.
- Each set satisfies the gameplay quality requirements.
- The CSV is syntactically valid.

Output only the CSV. Do not include Markdown code fences, introductory text, explanations or a concluding summary.