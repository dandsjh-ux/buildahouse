# Casa Lumen — build a house

An explorable 3D villa (three.js, single HTML file) with an infinity pool and a tropical garden.
Walk through it in daylight or at blue hour, furnish the rooms from the inventory, plant the garden,
and settle pets into their homes.

Play: https://dandsjh-ux.github.io/buildahouse/

Controls: WASD to walk, mouse to look, I for the inventory, T for day/evening, V for orbit view, H for help.

Graphics: the Graphics button switches between High, Balanced and Fast. Tablets and phones start on Fast.
The still parts of the villa and garden are merged when the page loads, so each frame needs far fewer draw calls.
On Balanced and Fast, shadows are redrawn only when something that casts one moves (a door, a pet, a swing).
Fast draws everything with plain matte materials, which tablet GPUs shade several times faster, keeps on only the
three lights nearest you (placed lamps included), and drops the resolution to as low as 70 % if a tablet still runs slowly.
