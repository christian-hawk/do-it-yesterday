## Description

This repository contains the backend for the Q&C platform, built with the [Nest](https://github.com/nestjs/nest) framework and TypeScript.

## Project Documentation

Comprehensive development guidelines, architectural overviews, and coding standards for this project can be found in the `/docs` directory.

**Start here: [Development Guidelines](./docs/00-DEVELOPMENT_GUIDELINES.md)**

This documentation covers:

- Core principles and best practices
- Project structure and module development
- Guidelines for controllers, services, repositories, DTOs, and interfaces
- Configuration, authentication, authorization, and error handling
- API documentation standards (Swagger)
- Architectural overview and information flow
- And more...

It is crucial for all developers working on this project to familiarize themselves with these guidelines to ensure code consistency and maintainability.

## Project setup

```bash
$ npm install
```

## Make sure shared module is built first
- Run the following command in the root
  
```bash
$ npm run build:shared

```

## Compile and run the project

```bash
# development
$ npm run start

# watch mode
$ npm run start:dev

# production mode
$ npm run start:prod
```

## Run tests

```bash
# unit tests
$ npm run test

# e2e tests
$ npm run test:e2e

# test coverage
$ npm run test:cov
```

## Resources

Check out a few resources that may come in handy when working with NestJS:

- Visit the [NestJS Documentation](https://docs.nestjs.com) to learn more about the framework.
- For questions and support, please visit our [Discord channel](https://discord.gg/G7Qnnhy).
- To dive deeper and get more hands-on experience, check out our official video [courses](https://courses.nestjs.com/).
- Deploy your application to AWS with the help of [NestJS Mau](https://mau.nestjs.com) in just a few clicks.
- Visualize your application graph and interact with the NestJS application in real-time using [NestJS Devtools](https://devtools.nestjs.com).
- Need help with your project (part-time to full-time)? Check out our official [enterprise support](https://enterprise.nestjs.com).
- To stay in the loop and get updates, follow us on [X](https://x.com/nestframework) and [LinkedIn](https://linkedin.com/company/nestjs).
- Looking for a job, or have a job to offer? Check out our official [Jobs board](https://jobs.nestjs.com).

## License

Nest is [MIT licensed](https://github.com/nestjs/nest/blob/master/LICENSE).
