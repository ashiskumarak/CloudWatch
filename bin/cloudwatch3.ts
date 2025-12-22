#!/usr/bin/env node
import * as cdk from 'aws-cdk-lib';
import { CloudWatch3Stack } from '../lib/cloudwatch3-stack';

const app = new cdk.App();
const account = process.env.CDK_DEFAULT_ACCOUNT;

// EC2 instance IDs per region
const ec2InstancesPerRegion: Record<string, string[]> = {
 'ap-south-2': ['i-014370e284c3f36ad'],
 'us-east-1': ['i-09f3a8c511341e599'],
};

Object.entries(ec2InstancesPerRegion).forEach(([region, instanceIds]) => {
  new CloudWatch3Stack(app, `CloudWatch3Stack-${region}`, {
    env: { account, region },
    ec2InstanceIds: instanceIds,
  });
});
