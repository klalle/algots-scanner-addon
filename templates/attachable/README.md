# Attachable-mall (föremål i handen)

Startvärdena i `animations.json` är **tridentens** handposer (skaft som hålls framåt). Modellen (`RP/models/entity/NAME.geo.json`) ska ha ett första ben som heter `pole` med:

```json
{ "name": "pole", "binding": "q.item_slot_to_bone_name(c.item_slot)", "pivot": [0.0, 24.0, 0.0] }
```
och kuberna placerade som i tridentens modell (skaft längs y, greppet kring y≈12). Justera sedan vinklarna live med XP-tricket i [docs/06-hallna-foremal.md](../../docs/06-hallna-foremal.md). Kopiera annars en vanilla-attachable från `Mojang/bedrock-samples`.