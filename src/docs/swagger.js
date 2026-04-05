const swaggerJSDoc = require('swagger-jsdoc');

const createSwaggerSpec = () => {
  const spec = swaggerJSDoc({
    definition: {
      openapi: '3.0.3',
      info: {
        title: 'Zorvyn Finance Dashboard API',
        version: '1.0.0',
        description: 'Backend API for finance records, users, and dashboard analytics.',
      },
      servers: [
        { url: 'http://localhost:4000', description: 'Local dev server' },
      ],
      components: {
        securitySchemes: {
          bearerAuth: {
            type: 'http',
            scheme: 'bearer',
            bearerFormat: 'JWT',
          },
        },
        schemas: {
          ErrorResponse: {
            type: 'object',
            properties: {
              error: { type: 'string' },
            },
          },
          LoginRequest: {
            type: 'object',
            required: ['email', 'password'],
            properties: {
              email: { type: 'string', format: 'email' },
              password: { type: 'string', minLength: 6 },
            },
          },
          UserCreateRequest: {
            type: 'object',
            required: ['fullName', 'email', 'password'],
            properties: {
              fullName: { type: 'string' },
              email: { type: 'string', format: 'email' },
              password: { type: 'string', minLength: 6 },
              role: { type: 'string', enum: ['viewer', 'analyst', 'admin'] },
              status: { type: 'string', enum: ['active', 'inactive'] },
            },
          },
          UserUpdateRequest: {
            type: 'object',
            properties: {
              fullName: { type: 'string' },
              email: { type: 'string', format: 'email' },
              password: { type: 'string', minLength: 6 },
              role: { type: 'string', enum: ['viewer', 'analyst', 'admin'] },
              status: { type: 'string', enum: ['active', 'inactive'] },
            },
          },
          RecordCreateRequest: {
            type: 'object',
            required: ['amount', 'kind', 'category', 'occurredOn'],
            properties: {
              amount: { type: 'number', minimum: 0.01 },
              kind: { type: 'string', enum: ['income', 'expense'] },
              category: { type: 'string' },
              occurredOn: { type: 'string', format: 'date' },
              notes: { type: 'string' },
            },
          },
          RecordUpdateRequest: {
            type: 'object',
            properties: {
              amount: { type: 'number', minimum: 0.01 },
              kind: { type: 'string', enum: ['income', 'expense'] },
              category: { type: 'string' },
              occurredOn: { type: 'string', format: 'date' },
              notes: { type: 'string' },
            },
          },
        },
      },
      security: [{ bearerAuth: [] }],
      paths: {
        '/health': {
          get: {
            summary: 'Health check',
            responses: {
              200: {
                description: 'Service is healthy',
              },
            },
          },
        },
        '/auth/login': {
          post: {
            summary: 'Login and get JWT',
            security: [],
            requestBody: {
              required: true,
              content: {
                'application/json': {
                  schema: { $ref: '#/components/schemas/LoginRequest' },
                },
              },
            },
            responses: {
              200: { description: 'Token issued' },
              401: { description: 'Invalid credentials', content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } } },
            },
          },
        },
        '/auth/me': {
          get: {
            summary: 'Get current user info',
            responses: {
              200: { description: 'Current user' },
              401: { description: 'Unauthorized', content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } } },
            },
          },
        },
        '/users': {
          get: {
            summary: 'List users (admin)',
            parameters: [
              { name: 'status', in: 'query', schema: { type: 'string', enum: ['active', 'inactive'] } },
              { name: 'role', in: 'query', schema: { type: 'string', enum: ['viewer', 'analyst', 'admin'] } },
            ],
            responses: {
              200: { description: 'User list' },
              403: { description: 'Forbidden', content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } } },
            },
          },
          post: {
            summary: 'Create user (admin)',
            requestBody: {
              required: true,
              content: {
                'application/json': { schema: { $ref: '#/components/schemas/UserCreateRequest' } },
              },
            },
            responses: {
              201: { description: 'User created' },
              409: { description: 'Email exists', content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } } },
            },
          },
        },
        '/users/{id}': {
          get: {
            summary: 'Get user by id (admin)',
            parameters: [
              { name: 'id', in: 'path', required: true, schema: { type: 'integer' } },
            ],
            responses: {
              200: { description: 'User details' },
              404: { description: 'Not found', content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } } },
            },
          },
          patch: {
            summary: 'Update user (admin)',
            parameters: [
              { name: 'id', in: 'path', required: true, schema: { type: 'integer' } },
            ],
            requestBody: {
              content: {
                'application/json': { schema: { $ref: '#/components/schemas/UserUpdateRequest' } },
              },
            },
            responses: {
              200: { description: 'User updated' },
              409: { description: 'Email exists', content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } } },
            },
          },
        },
        '/records': {
          get: {
            summary: 'List records (analyst/admin)',
            parameters: [
              { name: 'from', in: 'query', schema: { type: 'string', format: 'date' } },
              { name: 'to', in: 'query', schema: { type: 'string', format: 'date' } },
              { name: 'category', in: 'query', schema: { type: 'string' } },
              { name: 'kind', in: 'query', schema: { type: 'string', enum: ['income', 'expense'] } },
              { name: 'minAmount', in: 'query', schema: { type: 'number' } },
              { name: 'maxAmount', in: 'query', schema: { type: 'number' } },
              { name: 'limit', in: 'query', schema: { type: 'integer', minimum: 1, maximum: 200 } },
              { name: 'offset', in: 'query', schema: { type: 'integer', minimum: 0 } },
              { name: 'sort', in: 'query', schema: { type: 'string', enum: ['date_desc', 'date_asc', 'amount_desc', 'amount_asc'] } },
            ],
            responses: {
              200: { description: 'Record list' },
            },
          },
          post: {
            summary: 'Create record (admin)',
            requestBody: {
              required: true,
              content: {
                'application/json': { schema: { $ref: '#/components/schemas/RecordCreateRequest' } },
              },
            },
            responses: {
              201: { description: 'Record created' },
              400: { description: 'Validation error', content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } } },
            },
          },
        },
        '/records/{id}': {
          get: {
            summary: 'Get record by id (analyst/admin)',
            parameters: [
              { name: 'id', in: 'path', required: true, schema: { type: 'integer' } },
            ],
            responses: {
              200: { description: 'Record details' },
              404: { description: 'Not found', content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } } },
            },
          },
          patch: {
            summary: 'Update record (admin)',
            parameters: [
              { name: 'id', in: 'path', required: true, schema: { type: 'integer' } },
            ],
            requestBody: {
              content: {
                'application/json': { schema: { $ref: '#/components/schemas/RecordUpdateRequest' } },
              },
            },
            responses: {
              200: { description: 'Record updated' },
              404: { description: 'Not found', content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } } },
            },
          },
          delete: {
            summary: 'Delete record (admin)',
            parameters: [
              { name: 'id', in: 'path', required: true, schema: { type: 'integer' } },
            ],
            responses: {
              204: { description: 'Record deleted' },
              404: { description: 'Not found', content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } } },
            },
          },
        },
        '/dashboard/summary': {
          get: {
            summary: 'Dashboard summary (viewer+)',
            parameters: [
              { name: 'from', in: 'query', schema: { type: 'string', format: 'date' } },
              { name: 'to', in: 'query', schema: { type: 'string', format: 'date' } },
            ],
            responses: {
              200: { description: 'Summary payload' },
            },
          },
        },
      },
    },
    apis: [],
  });

  return spec;
};

module.exports = { createSwaggerSpec };
