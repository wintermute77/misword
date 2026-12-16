## Input 1
I've got a few feedback notes from user testing that I need to create tickets for.
Attachments: none

## Input 2
Each input is a single feedback note
Attachments: none

## Input 3
We need a logo on the landing screen, instead of the current title + strapline. I've dropped one into `design/misword-logo.png` - can we use that?
Attachments: design/misword-logo.png

## Input 4
I think the Start / Join buttons on the landing screen could be made more friendly by relabelling "Session" to "Game". The "session owner" naming convention elsewhere is ok to keep, though.
Attachments: none

## Input 5
The in-round clue screen is a bit busy, I think. It needs to be simpler and more helpful. There are currently four lines above the items list: the "you are" title, a subtitle e.g "Conceal the target", the "Items" list title and an introductory subtitle e.g. "Target marked". I think we can lose the "Items" list title and its introductory subtitle, and make the subtitle text below the "you are" title a bit more of a "how to play" intro. For insiders, that could be something like "Think of a word that links to the highlighted target word". For guessers, perhaps just "Guess the target word". The existing ones are too... stratagic. We need to be a bit more hand-holding in showing players what they need to do next.
Attachments: none

## Input 6
On the in-round clue screen, can we relabel "Speaking order" to "Player order"?
Attachments: none

## Input 7
The join code appears on the clues screen. I don't think it needs to; perhaps just as a menu item for the session owner?
Attachments: none

## Input 8
I did encounter one instance where two players in the same got the same animal, albeit different adjectives. Can we ensure that the random generation doesn't use an animal or adjective that already exists in the session? If a player chooses one that's already in use, that's fine.
Attachments: none

## Input 9
I'm not sure about the red styling for the target word on the clues page; can we use the green instead?
Attachments: none

## Input 10
On the results page, could we highlight the target word in green and, if the guesser guessed incorrectly, their incorrect choice was styled in the red?
Attachments: none

## Input 11
Also on the results page, the stats below the "<name> was the guesser" title could be clearer I think. Instead of e.g."Guessed <word> / correct", can we say "They correctly guessed <word>", and can the votes line below it count correct votes rather than incorrect ones?
Attachments: none

## Input 12
That's all the feedback. Input complete.
Attachments: none

## Decision reply 1 (Phase 3)
The split looks good, but don't attach them to epics. Start with ticket one, the landing screen logo.

## Refinement input 1 (ticket 01)
For any "Purpose of the User Story" gaps in this session, use your suggested update.
The screen reader announces the logo by name.
Add the logo's width and its spacing above and below to Design Specifications for each breakpoint in Design References.
The application name is visible when the logo cannot load

## Refinement input 2 (ticket 01)
Resolve 3.1 using your suggested update.

## Clarification 1 (Phase 5, ticket 01)
Question asked: Gap 3.1's suggested update leaves the 12 values blank. What should the logo width and the spacing above and below be, in px, at each breakpoint (Desktop, Small Desktop, Tablet, Mobile)?
Answer: The logo width should be 100% of the container width on all devices, with 0 spacing above and below.

## Refinement input 3 (ticket 01)
Mark ticket one final and create ticket two

## Refinement input 4 (ticket 02)
1.1 - use your required update
3.1 - option A
3.2 - use your required update

## Refinement input 5 (ticket 02)
1.1 - use your required update

## Refinement input 6 (ticket 02)
Mark ticket two final and create ticket three

## Refinement input 7 (ticket 03)
1.1 - use your required update
3.1 = option B
3.2 - ignore this. It won't make enough difference to count, and anyone close enough to discern a few pixels difference in the list position will be able to read the big "you are the guesser" title above it.
3.3 - option A

## Refinement input 8 (ticket 03)
Mark ticket three final and create ticket four

## Refinement input 9 (ticket 04)
Change the How to play wording and the voting phase Title too

## Refinement input 10 (ticket 04)
Mark ticket four final and create ticket five

## Refinement input 11 (ticket 05)
1.1 and 3.1 - use your required updates, 3.2 - option A

## Refinement input 12 (ticket 05)
3.1 and 3.2 - use your required updates

## Refinement input 13 (ticket 05)
Mark ticket five final and create ticket six

## Refinement input 14 (ticket 06)
Use your updates for 3.1 and 3.3, and option A for 3.2

## Refinement input 15 (ticket 06)
Mark ticket six final and create ticket seven

## Refinement input 16 (ticket 07)
1.1 - use your required update
1.2 - option A
3.1 - use your required update

## Refinement input 17 (ticket 07)
Mark ticket seven final and create ticket eight

## Refinement input 18 (ticket 08)
1.1 oxblood option, use your updates for 3.1, 3.2 and 3.3

## Refinement input 19 (ticket 08)
Mark ticket eight final and create ticket nine

## Refinement input 20 (ticket 09)
1.1 - use your required update
3.1 - option A
3.2 - use your required update
3.3 - use your required update

## Refinement input 21 (ticket 09)
Mark ticket nine final
