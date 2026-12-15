# https://picture.learntosolveit.com

## Understand the Picture of the Day

A browser extension and web application that displays beautiful pictures from
NASA APOD, Wikipedia POD, and Bing POD on every new tab, with AI-enhanced
descriptions featuring simplified explanations and interactive Wikipedia links.


### Video 

https://www.youtube.com/watch?v=6l7RlQi3rDg


**Credits**

- Images from NASA's Astronomy Picture of the Day
- Wikipedia Picture of the Day
- Bing Picture of the Day

**Copyright**

2026 Senthil Kumaran <orsenthil@gmail.com>
## Docker image

The image is public on Docker Hub: `skumaran/picture`. The `Build and push Docker image`
GitHub Action publishes `latest` and a `sha-<commit>` tag on every push to `main`
(needs the repository secrets `DOCKERHUB_USERNAME` and `DOCKERHUB_TOKEN`). To deploy the new image run `k8s/deploy.sh`.
