# 03. Workflow Diagrams

## Asking a question
```
Student types a question
        |
Server turns the question into an embedding
        |
Atlas finds the closest chunks
        |
   Relevant enough?
    |            |
   yes           no
    |            |
Gemini answers   Reply: "I don't know based on
from chunks      the available campus information."
    |            |
Show sources     |
    |            |
    Save both messages
```

## Adding a document
```
Admin enters password and picks a PDF
        |
Checks: password, type, size under 4 MB
        |
Extract text page by page
        |
Split into chunks (keep page number)
        |
Create an embedding per chunk
        |
Save in Atlas
```

## Adding FAQs
```
Verified question and answer list
        |
One chunk per question
        |
Same embedding and storage as PDFs
```

## Visitor journey
```
Open site -> Chat screen -> Pick a suggestion or type -> Read answer -> Check source
                 |
                 +-> FAQ page
```
